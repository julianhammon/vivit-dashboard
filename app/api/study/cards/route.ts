import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { AI_MODEL, costUsd, priceFor } from "@/lib/ai/pricing";
import { admit, charge } from "@/lib/server/usage";
import { CARDS_SYSTEM, CardsRequest, GeneratedCards, tidyCards } from "@/lib/study/cards";

// Flashcards from notes, typed or photographed. Behind the access code and
// the usage limits, like the assistant. Nothing is saved here: the student
// looks the cards over and keeps the ones they want, on their device.

export const maxDuration = 120;

let client: Anthropic | null = null;
function anthropic(): Anthropic {
  client ??= new Anthropic();
  return client;
}

function fail(status: number, error: string) {
  return Response.json({ error }, { status, headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const raw = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  const body = CardsRequest.safeParse(raw);
  if (!body.success) return fail(400, body.error.issues[0]?.message ?? "Paste some notes or add a photo.");
  const refused = await admit(request, raw ?? {});
  if (refused) return refused;

  const { text, image, topic } = body.data;
  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  if (image) content.push({ type: "image", source: { type: "base64", media_type: image.type, data: image.data } });
  content.push({
    type: "text",
    text: [topic ? `These are for: ${topic}.` : null, text ? `My notes:\n\n${text}` : "Make flashcards from this photo."].filter(Boolean).join("\n\n"),
  });

  try {
    const response = await anthropic().beta.messages.parse(
      {
        model: AI_MODEL,
        max_tokens: 16000,
        // If a safety check declines by mistake, the API finishes on another model instead of failing.
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "low", format: betaZodOutputFormat(GeneratedCards) },
        system: CARDS_SYSTEM,
        messages: [{ role: "user", content }],
      },
      { signal: request.signal },
    );
    await charge(costUsd(response.usage, priceFor(response.model)));

    if (response.stop_reason === "refusal") return fail(422, "Those notes could not be turned into cards.");
    if (response.stop_reason === "max_tokens") return fail(422, "Those notes are too long for one set. Try half of them.");
    const out = response.parsed_output;
    if (!out) return fail(502, "The cards came back unreadable. Try again.");
    return Response.json(tidyCards(out), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    if (request.signal.aborted) return fail(499, "Stopped.");
    if (error instanceof Anthropic.RateLimitError) return fail(503, "Claude is busy right now. Try again in a minute.");
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) return fail(503, "Flashcards from notes are not set up on the server yet.");
    if (error instanceof Anthropic.APIConnectionError) return fail(502, "Could not reach Claude. Try again.");
    console.error("cards from notes failed:", error instanceof Anthropic.APIError ? `${error.status} ${error.name}` : error instanceof Error ? error.name : "unknown");
    return fail(502, "Could not make cards just now. Try again.");
  }
}
