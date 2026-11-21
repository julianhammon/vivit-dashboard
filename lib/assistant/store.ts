"use client";

import { create } from "zustand";
import { postAI, refusalOf, useAccess, type Refusal } from "@/lib/assistant/access";
import { applyProposal, runUndo, type Undo } from "@/lib/assistant/proposals";
import type { AssistantContext, ChatTurn, OpenTarget, Proposal, StreamEvent } from "@/lib/assistant/protocol";
import { contextLine } from "@/lib/assistant/prompt";
import { buildSnapshot } from "@/lib/assistant/snapshot";
import { toISODate } from "@/lib/domain/local-date";
import { viewForPath } from "@/lib/nav";

// The conversation with the assistant. It lives outside the panel because the
// panel is drawn in two places (docked on a desktop, a drawer on a phone), and
// it is kept on this device so it survives closing the app.

export type ProposalState = "waiting" | "saving" | "done" | "dismissed" | "undone";

export type ChatProposal = {
  id: string;
  proposal: Proposal;
  state: ProposalState;
  /** What was done, once confirmed: "Added 3 items". */
  label: string | null;
  undo: Undo | null;
  error: string | null;
};

export type ChatMessage = {
  id: string;
  role: "user" | "assistant";
  text: string;
  /** A question as it was sent: with the date, time and view line in front. */
  sent?: string;
  proposals: ChatProposal[];
  opens: OpenTarget[];
  /** What it is doing while it works, like "Looking at your homework". */
  status: string | null;
  error: string | null;
  pending: boolean;
};

type Ask = { text: string; focus?: string | null };

type AssistantState = {
  messages: ChatMessage[];
  busy: boolean;
  /** A question asked before the access code was entered, sent once it is. */
  queued: Ask | null;
  /** Why the code screen is showing again, like "That access code is not right." */
  codeNotice: string | null;
  ask: (ask: Ask) => void;
  stop: () => void;
  clear: () => void;
  confirm: (messageId: string, proposalId: string) => Promise<void>;
  dismiss: (messageId: string, proposalId: string) => void;
  undo: (messageId: string, proposalId: string) => Promise<void>;
};

const STORAGE_KEY = "vivit.assistant.chat.v1";
const KINDS: ReadonlySet<string> = new Set<Proposal["kind"]>(["add-assignments", "change-assignment", "finish-assignments", "save-steps", "add-deck", "records"]);
const KEEP = 40;
/** How many earlier messages go with each question. Older ones are dropped from the request, not from the screen. */
const HISTORY = 16;

let controller: AbortController | null = null;
const id = () => crypto.randomUUID();
const pad = (n: number) => String(n).padStart(2, "0");

function load(): ChatMessage[] {
  try {
    const saved = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]") as ChatMessage[];
    if (!Array.isArray(saved)) return [];
    // A proposal left mid-save when the app closed is shown as waiting again.
    return saved.map((m) => ({
      ...m,
      pending: false,
      status: null,
      proposals: (m.proposals ?? []).map((p) => (p.state === "saving" ? { ...p, state: "waiting" as const } : p)),
      opens: m.opens ?? [],
    }));
  } catch {
    return [];
  }
}

function save(messages: ChatMessage[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-KEEP)));
  } catch {
    // Storage can be unavailable; the conversation still works for this visit.
  }
}

/** A proposal in a few words, for the history the assistant sees. */
function describe(p: Proposal): string {
  switch (p.kind) {
    case "add-assignments":
      return `add ${p.items.map((i) => `"${i.title}"`).join(", ")}`;
    case "change-assignment":
      return `change "${p.title}" (${Object.keys(p.changes).join(", ")})`;
    case "finish-assignments":
      return `mark ${p.items.map((i) => `"${i.title}"`).join(", ")} done`;
    case "save-steps":
      return `save ${p.steps.length} steps to "${p.title}"`;
    case "add-deck":
      return `save ${p.cards.length} flashcards as "${p.title}"`;
    case "records":
      return p.lines.join("; ").slice(0, 1200);
  }
}

const OUTCOME: Record<ProposalState, string> = {
  waiting: "not answered yet",
  saving: "being saved",
  done: "the student confirmed it",
  dismissed: "the student said not now",
  undone: "confirmed, then undone",
};

/** What was said, plus what came of each proposal, so a later question can refer back to it. */
function asTurn(m: ChatMessage): ChatTurn {
  const notes = m.proposals.map((p) => `[Proposed: ${describe(p.proposal)}. Outcome: ${OUTCOME[p.state]}.]`);
  const text = (m.role === "user" ? m.sent : null) ?? (m.text.trim() || (m.role === "assistant" ? "(no reply)" : ""));
  return { role: m.role, content: [text, ...notes].join("\n").slice(0, 8000) };
}

function contextFor(focus: string | null | undefined): AssistantContext {
  const now = new Date();
  return {
    today: toISODate(now),
    time: `${pad(now.getHours())}:${pad(now.getMinutes())}`,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    view: viewForPath(window.location.pathname)?.title ?? null,
    focus: focus ?? null,
  };
}

export const useAssistant = create<AssistantState>()((set, get) => {
  const patchMessage = (messageId: string, patch: (m: ChatMessage) => Partial<ChatMessage>) =>
    set((s) => ({ messages: s.messages.map((m) => (m.id === messageId ? { ...m, ...patch(m) } : m)) }));
  const patchProposal = (messageId: string, proposalId: string, patch: Partial<ChatProposal>) =>
    patchMessage(messageId, (m) => ({ proposals: m.proposals.map((p) => (p.id === proposalId ? { ...p, ...patch } : p)) }));

  async function send({ text, focus }: Ask) {
    const question = text.trim();
    if (!question || get().busy) return;
    const context = contextFor(focus);
    const user: ChatMessage = {
      id: id(),
      role: "user",
      text: question,
      sent: `${contextLine(context)}\n${question}`,
      proposals: [],
      opens: [],
      status: null,
      error: null,
      pending: false,
    };
    const reply: ChatMessage = { id: id(), role: "assistant", text: "", proposals: [], opens: [], status: "Thinking", error: null, pending: true };
    const history = [...get().messages, user].slice(-HISTORY).map(asTurn);
    // The history must start with the student.
    while (history.length > 1 && history[0].role !== "user") history.shift();
    set((s) => ({ messages: [...s.messages, user, reply], busy: true }));
    const update = (patch: (m: ChatMessage) => Partial<ChatMessage>) => patchMessage(reply.id, patch);

    controller = new AbortController();
    try {
      const snapshot = await buildSnapshot(new Date());
      const res = await postAI("/api/assistant", { messages: history, context, snapshot }, controller.signal);
      if (!res.ok || !res.body) {
        const refusal: Refusal = await refusalOf(res);
        if (refusal.reason === "code") {
          // A wrong code goes back to the code screen; the question waits for the right one.
          set((s) => ({ queued: { text: question, focus }, codeNotice: refusal.error, messages: s.messages.filter((m) => m.id !== user.id && m.id !== reply.id) }));
          return;
        }
        throw new Error(refusal.error);
      }
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let newline;
        while ((newline = buffer.indexOf("\n")) >= 0) {
          const line = buffer.slice(0, newline);
          buffer = buffer.slice(newline + 1);
          if (!line.trim()) continue;
          const event = JSON.parse(line) as StreamEvent;
          if (event.type === "text") update((m) => ({ text: m.text + event.text, status: null }));
          else if (event.type === "status") update(() => ({ status: event.text }));
          else if (event.type === "proposal") {
            // The server checked it against the schema before sending it; this keeps out anything else.
            if (KINDS.has(event.proposal?.kind)) {
              const proposal: ChatProposal = { id: event.id, proposal: event.proposal, state: "waiting", label: null, undo: null, error: null };
              update((m) => ({ proposals: [...m.proposals, proposal] }));
            }
          } else if (event.type === "open") update((m) => ({ opens: [...m.opens, event.target] }));
          else if (event.type === "error") update(() => ({ error: event.message }));
        }
      }
    } catch (error) {
      const stopped = error instanceof DOMException && error.name === "AbortError";
      // With no connection, fetch fails with a TypeError: "Failed to fetch", "NetworkError…", or Safari's "Load failed".
      const offline = navigator.onLine === false || (error instanceof TypeError && /fetch|network|load failed/i.test(error.message));
      update((m) => ({
        error: stopped
          ? m.text
            ? null
            : "Stopped."
          : offline
            ? "No connection. The assistant needs the internet; everything else works offline."
            : error instanceof Error
              ? error.message
              : "Something went wrong. Try again.",
      }));
    } finally {
      controller = null;
      update(() => ({ pending: false, status: null }));
      set({ busy: false });
      save(get().messages);
    }
  }

  return {
    messages: [],
    busy: false,
    queued: null,
    codeNotice: null,

    ask: (ask) => {
      if (!useAccess.getState().code) {
        set({ queued: ask });
        return;
      }
      void send(ask);
    },

    stop: () => controller?.abort(),

    clear: () => {
      controller?.abort();
      set({ messages: [], busy: false, queued: null });
      save([]);
    },

    confirm: async (messageId, proposalId) => {
      const item = get().messages.find((m) => m.id === messageId)?.proposals.find((p) => p.id === proposalId);
      if (!item || item.state !== "waiting") return;
      patchProposal(messageId, proposalId, { state: "saving", error: null });
      try {
        const applied = await applyProposal(item.proposal);
        patchProposal(messageId, proposalId, { state: "done", label: applied.label, undo: applied.undo });
      } catch (error) {
        patchProposal(messageId, proposalId, { state: "waiting", error: error instanceof Error ? error.message : "Could not save that." });
      }
      save(get().messages);
    },

    dismiss: (messageId, proposalId) => {
      patchProposal(messageId, proposalId, { state: "dismissed" });
      save(get().messages);
    },

    undo: async (messageId, proposalId) => {
      const item = get().messages.find((m) => m.id === messageId)?.proposals.find((p) => p.id === proposalId);
      if (!item?.undo || item.state !== "done") return;
      try {
        await runUndo(item.undo);
        patchProposal(messageId, proposalId, { state: "undone", error: null });
      } catch (error) {
        patchProposal(messageId, proposalId, { error: error instanceof Error ? error.message : "Could not undo that." });
      }
      save(get().messages);
    },
  };
});

// Pick up the conversation where it was left, on this device.
if (typeof window !== "undefined") useAssistant.setState({ messages: load() });

// Once the access code is entered, send the question that was waiting for it.
if (typeof window !== "undefined") {
  useAccess.subscribe((state, previous) => {
    if (!state.code || previous.code) return;
    const queued = useAssistant.getState().queued;
    useAssistant.setState({ queued: null, codeNotice: null });
    if (queued) useAssistant.getState().ask(queued);
  });
}
