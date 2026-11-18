import Anthropic from "@anthropic-ai/sdk";
import { AI_MODEL, costUsd, priceFor, type Usage } from "@/lib/ai/pricing";
import { ASSISTANT_SYSTEM } from "@/lib/assistant/prompt";
import { AssistantRequest, type StreamEvent } from "@/lib/assistant/protocol";
import { assistantTools } from "@/lib/assistant/tools";
import { admit, charge } from "@/lib/server/usage";

// The assistant: Claude with tools that read the snapshot of the student's
// work their browser sent, and propose changes for them to confirm. The reply
// streams back as newline-separated JSON events. Behind the access code and
// the usage limits; what each answer cost is added to the month's total.

export const maxDuration = 120;

let client: Anthropic | null = null;
function anthropic(): Anthropic {
  client ??= new Anthropic();
  return client;
}

function messageFor(error: unknown): string {
  if (error instanceof Anthropic.RateLimitError) return "Claude is busy right now. Try again in a minute.";
  if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) return "The assistant is not set up on the server yet.";
  if (error instanceof Anthropic.APIConnectionError) return "Could not reach Claude. Try again.";
  if (error instanceof Anthropic.APIError) return "The assistant hit a problem. Try again.";
  return "Something went wrong. Try again.";
}

const ZERO: Usage = { input_tokens: 0, output_tokens: 0, cache_creation_input_tokens: 0, cache_read_input_tokens: 0 };

export async function POST(request: Request) {
  const raw = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const body = AssistantRequest.safeParse(raw);
  if (!body.success || body.data.messages.at(-1)?.role !== "user") {
    return Response.json({ error: "That message could not be read." }, { status: 400 });
  }
  const refused = await admit(request, raw ?? {});
  if (refused) return refused;
  const { messages, context, snapshot } = body.data;

  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let open = true;
      const emit = (event: StreamEvent) => {
        if (open) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      };
      let spent = 0;
      // Token counts across the turns, for one line in the server log (numbers only, no content).
      const total = { turns: 0, input: 0, output: 0, cacheWrite: 0, cacheRead: 0 };

      try {
        // Each question already starts with its own date, time and view line
        // (added by the panel when it was asked), so earlier messages never
        // change and a follow-up can reuse the cached conversation.
        const history: Anthropic.Beta.BetaMessageParam[] = messages.map((m) => ({ role: m.role, content: m.content }));

        const runner = anthropic().beta.messages.toolRunner(
          {
            model: AI_MODEL,
            // A chat answer is short; the cap also bounds what one answer can cost.
            max_tokens: 8000,
            // The tools and these instructions are the same for every student, so they are cached
            // for an hour as one shared start; the conversation after them is cached per answer
            // (the top-level marker below), so later turns of a tool loop read it back.
            system: [{ type: "text", text: ASSISTANT_SYSTEM, cache_control: { type: "ephemeral", ttl: "1h" } }],
            messages: history,
            tools: assistantTools(snapshot, context, emit),
            stream: true,
            max_iterations: 8,
            thread: false,
            // A chat should answer quickly; low effort still plans well with the data in hand.
            output_config: { effort: "low" },
            cache_control: { type: "ephemeral" },
            // If a safety check declines by mistake, the API finishes on another model instead of failing.
            betas: ["server-side-fallback-2026-07-01"],
            fallbacks: "default",
          },
          { signal: request.signal },
        );

        let wrote = false;
        for await (const turn of runner) {
          // What this turn used, from the stream itself, so a stopped answer is still counted.
          let usage: Usage = { ...ZERO };
          let model = AI_MODEL;
          let wroteThisTurn = false;
          try {
            for await (const event of turn) {
              if (event.type === "message_start") {
                model = event.message.model;
                usage = { ...ZERO, ...pick(event.message.usage) };
              } else if (event.type === "message_delta") {
                usage = { ...usage, ...pick(event.usage) };
              } else if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
                // Text from a later turn starts a new paragraph.
                if (!wroteThisTurn && wrote) emit({ type: "text", text: "\n\n" });
                wroteThisTurn = true;
                wrote = true;
                emit({ type: "text", text: event.delta.text });
              }
            }
          } finally {
            spent += costUsd(usage, priceFor(model));
            total.turns += 1;
            total.input += usage.input_tokens;
            total.output += usage.output_tokens;
            total.cacheWrite += usage.cache_creation_input_tokens ?? 0;
            total.cacheRead += usage.cache_read_input_tokens ?? 0;
          }
          const message = await turn.finalMessage();
          if (message.stop_reason === "refusal") {
            emit({ type: "error", message: "That is not something I can help with." });
            break;
          }
          if (message.stop_reason === "max_tokens" && message.content.some((b) => b.type === "tool_use")) {
            emit({ type: "error", message: "That ran too long. Try asking for less at once." });
            break;
          }
        }
        emit({ type: "done" });
      } catch (error) {
        if (!request.signal.aborted) {
          console.error("assistant failed:", error instanceof Anthropic.APIError ? `${error.status} ${error.name}` : error instanceof Error ? error.name : "unknown");
          emit({ type: "error", message: messageFor(error) });
        }
      } finally {
        open = false;
        controller.close();
        await charge(spent);
        console.log(
          `assistant: ${total.turns} turns, ${total.input} in, ${total.cacheRead} cache read, ${total.cacheWrite} cache write, ${total.output} out, $${spent.toFixed(4)}`,
        );
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store",
    },
  });
}

/** The token counts in a usage object, leaving out anything that is not a number. */
function pick(usage: object | null | undefined): Partial<Usage> {
  const out: Partial<Usage> = {};
  if (!usage) return out;
  for (const key of ["input_tokens", "output_tokens", "cache_creation_input_tokens", "cache_read_input_tokens"] as const) {
    const value = (usage as Record<string, unknown>)[key];
    if (typeof value === "number") out[key] = value;
  }
  const split = (usage as Record<string, unknown>).cache_creation;
  if (split && typeof split === "object") {
    const hour = (split as Record<string, unknown>).ephemeral_1h_input_tokens;
    if (typeof hour === "number") out.cache_creation = { ephemeral_1h_input_tokens: hour };
  }
  return out;
}
