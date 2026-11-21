"use client";

import { Fragment, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePathname } from "next/navigation";
import type { LucideIcon } from "lucide-react";
import { ArrowUp, BookOpen, CalendarClock, Check, Clock, KeyRound, Layers, ListChecks, ListTree, Loader2, Repeat, RotateCcw, Sparkles, Square, Undo2, X } from "lucide-react";
import { toast } from "sonner";
import { ActionButton } from "@/components/common/action-button";
import { useAccess } from "@/lib/assistant/access";
import type { OpenTarget, Proposal } from "@/lib/assistant/protocol";
import { useAssistant, type ChatMessage, type ChatProposal } from "@/lib/assistant/store";
import { useAssignments } from "@/lib/data/assignments";
import { useCourses } from "@/lib/data/courses";
import { useDecks, useStartFocus } from "@/lib/data/study";
import { KIND_LABEL } from "@/lib/data/types";
import { addMinutes, formatClock, formatDuration, formatShortDate, roundUpMinutes, todayOrTonight } from "@/lib/dates";
import { DEFAULT_ESTIMATE_MIN, attention, nextTest, suggestedOrder } from "@/lib/domain/attention";
import { formatTimeOfDay, fromISODate } from "@/lib/domain/local-date";
import { viewForPath } from "@/lib/nav";
import { useUI } from "@/lib/ui-store";
import { useNow } from "@/lib/use-now";
import { cn } from "@/lib/utils";

const noSubscribe = () => () => {};

/**
 * The assistant panel: ask about your work, or ask it to add or change
 * something. It is an AI and says so; it proposes changes, and each one waits
 * for the student's Confirm. Docked on a desktop, a drawer everywhere else
 * (`roomy`); both show the same conversation.
 */
export function AssistantContent({ onClose, roomy = false }: { onClose: () => void; roomy?: boolean }) {
  const pathname = usePathname();
  const view = viewForPath(pathname);
  // The saved conversation and code live in this browser only, so they show once React has the page.
  const mounted = useSyncExternalStore(noSubscribe, () => true, () => false);
  const code = useAccess((s) => s.code);
  const messages = useAssistant((s) => s.messages);
  const busy = useAssistant((s) => s.busy);
  const clear = useAssistant((s) => s.clear);
  const list = useRef<HTMLDivElement>(null);

  // Keep the newest words in view as the reply streams in.
  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const locked = mounted && !code;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className={cn("flex shrink-0 items-center gap-2 border-b border-line pr-1.5 pl-3.5", roomy ? "h-[52px]" : "h-10")}>
        <Sparkles className="size-[15px] shrink-0 text-gold" strokeWidth={1.7} />
        <span className="font-display text-[17px] leading-none font-medium">Assistant</span>
        <span className="rounded-[3px] border border-gold-line px-1 py-px text-[9.5px] leading-none font-semibold tracking-[0.08em] text-gold" title="Answers come from an AI">
          AI
        </span>
        <span className="ml-auto truncate rounded-full border border-line-strong px-2.5 py-0.5 text-[11px] text-ink-3">Looking at: {view?.title ?? "VIVIT"}</span>
        {mounted && messages.length > 0 && (
          <button
            type="button"
            onClick={clear}
            disabled={busy}
            aria-label="New conversation"
            title="New conversation"
            className="grid size-7 shrink-0 place-items-center rounded-sm text-ink-3 outline-none hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/60 disabled:opacity-40 pointer-coarse:size-10"
          >
            <RotateCcw className="size-[14px] pointer-coarse:size-[18px]" strokeWidth={1.7} />
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close assistant"
          className="grid size-7 shrink-0 place-items-center rounded-sm text-ink-3 outline-none hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/60 pointer-coarse:size-10"
        >
          <X className="size-[15px] pointer-coarse:size-5" strokeWidth={1.7} />
        </button>
      </div>

      <div ref={list} role="log" aria-live="polite" aria-label="Conversation" className="scroll-y flex min-h-0 flex-1 flex-col gap-3.5 p-3.5">
        {!mounted ? null : locked ? (
          <>
            <SuggestedOrder />
            <CodeGate />
          </>
        ) : messages.length === 0 ? (
          <>
            <SuggestedOrder />
            <QuickAsks />
          </>
        ) : (
          messages.map((m) => <Message key={m.id} message={m} />)
        )}
      </div>

      <Composer disabled={!mounted || locked} />
    </div>
  );
}

// ── Before any question: the rules-based order, and things to try ─────────

/** What to do first, worked out by fixed rules (no AI): overdue first, then by due time, shortest first. */
function SuggestedOrder() {
  const now = useNow();
  const assignments = useAssignments();
  const openEditor = useUI((s) => s.openEditor);
  const startFocus = useStartFocus();
  const groups = now && assignments.data ? attention(assignments.data, now) : null;
  if (!groups) return null;
  const plan = suggestedOrder(groups);
  const minutes = plan.reduce((sum, item) => sum + (item.estimate_min ?? DEFAULT_ESTIMATE_MIN), 0);
  const finish = now && plan.length ? formatClock(roundUpMinutes(addMinutes(now, minutes + 10), 5)) : null;
  const first = plan[0];

  return (
    <section className="rounded-lg border border-gold-line bg-gold/[0.045] px-3.5 pt-3 pb-3.5">
      <div className="label-caps text-gold">Suggested order</div>
      {plan.length === 0 ? (
        <p className="mt-2 text-[13.5px] leading-[1.55] text-ink-2 pointer-coarse:text-[15px]">Nothing is due right now.</p>
      ) : (
        <>
          <p className="mt-2 text-[13.5px] leading-[1.55] pointer-coarse:text-[15px]">
            Start with <b className="font-medium">{first.title}</b>
            {groups.overdue.includes(first) ? ". It is overdue" : ""}
            {plan.length > 1 ? `, then ${plan.length - 1} more` : ""}. Done by about {finish}.
          </p>
          <ol className="mt-3 grid gap-[7px] border-t border-gold/15 pt-3 text-[12.5px] text-ink-2 pointer-coarse:text-[14px]">
            {plan.slice(0, 6).map((item, index) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => openEditor({ id: item.id })}
                  className="flex w-full items-baseline gap-2.5 text-left outline-none hover:text-ink focus-visible:text-gold"
                >
                  <b className="w-2.5 shrink-0 font-display text-[15px] leading-none font-medium text-gold">{index + 1}</b>
                  <span className="truncate">{item.title}</span>
                  <span className="ml-auto shrink-0 text-ink-3 tabular">{item.estimate_min ? formatDuration(item.estimate_min) : "no estimate"}</span>
                </button>
              </li>
            ))}
          </ol>
          <div className="mt-3.5 flex flex-wrap gap-2">
            <ActionButton
              tone="gold"
              onClick={() =>
                startFocus.mutate(
                  { id: crypto.randomUUID(), kind: "focus", minutes: 25, label: first.title, assignment_id: first.id, deck_id: null, at: new Date() },
                  { onSuccess: () => toast("Focus started: 25 minutes", { description: first.title }) },
                )
              }
            >
              <Clock />
              Start focus
            </ActionButton>
          </div>
        </>
      )}
      <p className="mt-3 text-[11px] leading-snug text-ink-3">Worked out by fixed rules, not AI: overdue first, then by due time, shortest first.</p>
    </section>
  );
}

function QuickAsks() {
  const now = useNow();
  const ask = useAssistant((s) => s.ask);
  const assignments = useAssignments();
  const courses = useCourses();
  const decks = useDecks();
  const openQuiz = useUI((s) => s.openQuiz);
  const openNotes = useUI((s) => s.openNotes);
  const when = now ? todayOrTonight(now.getHours()) : "today";

  // The next test's deck, if there is one, opens straight away; no AI needed.
  function quizNextTest() {
    const test = now && assignments.data ? nextTest(assignments.data, now) : null;
    if (!test) return ask({ text: "Quiz me on something I'm studying." });
    const deck = decks.data?.find((d) => d.assignment_id === test.id);
    if (deck) return openQuiz(deck.id);
    const course = courses.data?.find((c) => c.id === test.course_id)?.name;
    const date = test.due_date ? formatShortDate(fromISODate(test.due_date)) : null;
    openNotes({ topic: [test.title, [course, date].filter(Boolean).join(" ")].filter(Boolean).join(", "), assignmentId: test.id });
  }

  const asks: { label: string; icon: LucideIcon; run: () => void }[] = [
    { label: when === "tonight" ? "Plan my evening" : "Plan my day", icon: CalendarClock, run: () => ask({ text: when === "tonight" ? "Plan my evening." : "Plan my day." }) },
    { label: "What is due this week?", icon: ListChecks, run: () => ask({ text: "What is due this week?" }) },
    { label: "Break my next assignment into steps", icon: ListTree, run: () => ask({ text: "Break my next assignment into steps." }) },
    { label: "Quiz me for my next test", icon: BookOpen, run: quizNextTest },
    { label: "Make flashcards from my notes", icon: Layers, run: () => openNotes() },
  ];

  return (
    <section>
      <div className="label-caps px-0.5 pb-1 text-ink-3">Try asking</div>
      <div className="flex flex-col">
        {asks.map((a) => (
          <button
            key={a.label}
            type="button"
            onClick={a.run}
            className="flex h-[35px] items-center gap-2.5 border-b border-line px-0.5 text-left text-[13px] text-ink-2 outline-none hover:text-ink focus-visible:text-gold pointer-coarse:h-11 pointer-coarse:text-[15px]"
          >
            <a.icon className="size-[15px] shrink-0 text-ink-3" strokeWidth={1.7} />
            <span className="truncate">{a.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}

/** While the assistant is being tried, it needs an access code, typed once on each device. */
function CodeGate() {
  const setCode = useAccess((s) => s.setCode);
  const notice = useAssistant((s) => s.codeNotice);
  const queued = useAssistant((s) => s.queued);
  const [draft, setDraft] = useState("");

  return (
    <section className="rounded-lg border border-line bg-panel px-3.5 pt-3 pb-3.5">
      <div className="flex items-center gap-2">
        <KeyRound className="size-[15px] text-gold" strokeWidth={1.7} />
        <h2 className="font-display text-[17px] leading-tight font-medium">Turn on the AI assistant</h2>
      </div>
      <p className="mt-1.5 text-[13px] leading-relaxed text-ink-2 pointer-coarse:text-[14.5px]">
        It plans your evening, breaks work into steps, adds homework from a sentence and makes flashcards. While it is being tried, it needs the access code you were given.
      </p>
      <form
        className="mt-3 flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const value = draft.trim();
          if (value) setCode(value);
        }}
      >
        <input
          aria-label="Access code"
          placeholder="Access code"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="h-9 min-w-0 flex-1 rounded-md border border-line-strong bg-main px-3 text-[13.5px] tracking-[0.06em] text-ink outline-none placeholder:tracking-normal placeholder:text-ink-4 focus:border-gold-line pointer-coarse:h-11 pointer-coarse:text-base"
        />
        <button
          type="submit"
          disabled={!draft.trim()}
          className="h-9 shrink-0 rounded-md bg-gold px-3.5 text-[13.5px] font-medium text-black outline-none focus-visible:ring-2 focus-visible:ring-white/70 disabled:opacity-40 pointer-coarse:h-11 pointer-coarse:text-[15px]"
        >
          Turn on
        </button>
      </form>
      {notice && (
        <p role="alert" className="mt-2 text-[12.5px] text-gold">
          {notice}
        </p>
      )}
      {queued && <p className="mt-2 text-[12px] text-ink-3">Your question is sent as soon as the code is in.</p>}
    </section>
  );
}

// ── The conversation ───────────────────────────────────────────────────────

/** **bold** in a reply becomes bold; everything else is shown as written. */
function Rich({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*\n]+\*\*)/g).map((part, i) =>
        part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
          <b key={i} className="font-semibold text-ink">
            {part.slice(2, -2)}
          </b>
        ) : (
          <Fragment key={i}>{part}</Fragment>
        ),
      )}
    </>
  );
}

function Message({ message }: { message: ChatMessage }) {
  if (message.role === "user") {
    return (
      <div className="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-hover px-3 py-2 text-[13.5px] leading-snug whitespace-pre-wrap text-ink pointer-coarse:text-[15px]">
        {message.text}
      </div>
    );
  }
  return (
    <div className="max-w-full" data-reply>
      {message.text && (
        <div className="text-[13.5px] leading-relaxed whitespace-pre-wrap text-ink-2 pointer-coarse:text-[15px]">
          <Rich text={message.text} />
        </div>
      )}
      {message.proposals.map((p) => (
        <ProposalCard key={p.id} messageId={message.id} item={p} />
      ))}
      {message.opens.map((target, i) => (
        <OpenButton key={i} target={target} />
      ))}
      {message.pending && (
        <p className="mt-1.5 flex items-center gap-2 text-[12.5px] text-ink-3" role="status">
          <Loader2 className="size-3.5 animate-spin text-gold" />
          {message.status ?? (message.text ? "Writing" : "Thinking")}…
        </p>
      )}
      {message.error && (
        <p role="alert" className="mt-1.5 text-[12.5px] text-gold">
          {message.error}
        </p>
      )}
    </div>
  );
}

function dueWords(date: string | null | undefined, time: string | null | undefined): string | null {
  if (!date) return null;
  return `${formatShortDate(fromISODate(date))}${time ? ` at ${formatTimeOfDay(time)}` : ""}`;
}

function proposalTitle(p: Proposal): string {
  switch (p.kind) {
    case "add-assignments":
      return p.items.length === 1 ? "Add this?" : `Add these ${p.items.length}?`;
    case "change-assignment":
      return `Change “${p.title}”?`;
    case "finish-assignments":
      return p.items.length === 1 ? "Mark this done?" : `Mark these ${p.items.length} done?`;
    case "save-steps":
      return `Save these steps to “${p.title}”?`;
    case "add-deck":
      return `Save ${p.cards.length} flashcards as “${p.title}”?`;
    case "records":
      return p.title;
  }
}

/** The lines that say exactly what would change. */
function ProposalBody({ p }: { p: Proposal }) {
  const line = "text-[12.5px] leading-snug text-ink-2 pointer-coarse:text-[13.5px]";
  switch (p.kind) {
    case "add-assignments":
      return (
        <ul className="mt-1.5 grid gap-1.5">
          {p.items.map((item, i) => (
            <li key={i} className={line}>
              <span className="text-ink">{item.title}</span>
              <span className="block text-ink-3">
                {[item.course, item.kind !== "homework" ? KIND_LABEL[item.kind] : null, dueWords(item.due_date, item.due_time) ?? "No due date", item.estimate_min ? `about ${formatDuration(item.estimate_min)}` : null]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </li>
          ))}
        </ul>
      );
    case "change-assignment": {
      const c = p.changes;
      const rows: [string, string][] = [];
      if (c.title !== undefined) rows.push(["Title", c.title]);
      if (c.course !== undefined) rows.push(["Course", c.course ?? "None"]);
      if (c.kind !== undefined) rows.push(["Type", KIND_LABEL[c.kind]]);
      if (c.due_date !== undefined || c.due_time !== undefined) rows.push(["Due", c.due_date === null ? "No due date" : (dueWords(c.due_date, c.due_time) ?? (c.due_time ? `at ${formatTimeOfDay(c.due_time)}` : "No time"))]);
      if (c.estimate_min !== undefined) rows.push(["Estimate", c.estimate_min ? `about ${formatDuration(c.estimate_min)}` : "None"]);
      if (c.notes !== undefined) rows.push(["Notes", c.notes ?? "None"]);
      return (
        <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1">
          {rows.map(([k, v]) => (
            <Fragment key={k}>
              <dt className="text-[12px] text-ink-3">{k}</dt>
              <dd className={cn(line, "text-ink")}>{v}</dd>
            </Fragment>
          ))}
        </dl>
      );
    }
    case "finish-assignments":
      return (
        <ul className="mt-1.5 grid gap-1">
          {p.items.map((item) => (
            <li key={item.id} className={cn(line, "text-ink")}>
              {item.title}
            </li>
          ))}
        </ul>
      );
    case "save-steps": {
      const total = p.steps.reduce((sum, s) => sum + (s.minutes ?? 0), 0);
      return (
        <>
          <ol className="mt-1.5 grid gap-1">
            {p.steps.map((s, i) => (
              <li key={i} className={cn(line, "flex gap-2")}>
                <b className="w-3 shrink-0 font-display text-[14px] leading-none font-medium text-gold">{i + 1}</b>
                <span className="min-w-0 flex-1 text-ink">{s.text}</span>
                {s.minutes && <span className="shrink-0 text-ink-3 tabular">{s.minutes} min</span>}
              </li>
            ))}
          </ol>
          {total > 0 && <p className="mt-1.5 text-[12px] text-ink-3">About {formatDuration(total)} in all. Saved to its notes.</p>}
        </>
      );
    }
    case "add-deck":
      return (
        <>
          <ul className="mt-1.5 grid gap-1.5">
            {p.cards.slice(0, 3).map((c, i) => (
              <li key={i} className={line}>
                <span className="text-ink">{c.front}</span>
                <span className="block text-ink-3">{c.back}</span>
              </li>
            ))}
          </ul>
          {p.cards.length > 3 && <p className="mt-1.5 text-[12px] text-ink-3">And {p.cards.length - 3} more. Check them in Study once saved.</p>}
        </>
      );
    case "records":
      // A single change is the card's title already; several are listed.
      return p.lines.length > 1 ? (
        <ul className="mt-1.5 grid gap-1">
          {p.lines.map((text, i) => (
            <li key={i} className={cn(line, "text-ink")}>
              {text}
            </li>
          ))}
        </ul>
      ) : null;
  }
}

function ProposalCard({ messageId, item }: { messageId: string; item: ChatProposal }) {
  const confirm = useAssistant((s) => s.confirm);
  const dismiss = useAssistant((s) => s.dismiss);
  const undo = useAssistant((s) => s.undo);

  if (item.state === "done" || item.state === "undone") {
    return (
      <div
        className={cn("mt-2 flex items-center gap-2 rounded-md border border-line bg-panel px-2.5 py-1.5 text-[12.5px] pointer-coarse:text-[13.5px]", item.state === "undone" && "opacity-60")}
        data-proposal={item.state}
      >
        <Check className={cn("size-3.5 shrink-0", item.state === "undone" ? "text-ink-4" : "text-gold")} strokeWidth={2.4} />
        <span className={cn("min-w-0 flex-1", item.state === "undone" ? "text-ink-3 line-through" : "text-ink")}>{item.label}</span>
        {item.state === "undone" ? (
          <span className="shrink-0 text-[11.5px] text-ink-3">Undone</span>
        ) : (
          <button
            type="button"
            onClick={() => void undo(messageId, item.id)}
            className="flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[11.5px] text-ink-3 outline-none hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:py-1.5 pointer-coarse:text-[12.5px]"
          >
            <Undo2 className="size-3" /> Undo
          </button>
        )}
      </div>
    );
  }

  if (item.state === "dismissed") {
    return (
      <p className="mt-2 text-[12px] text-ink-3" data-proposal="dismissed">
        Not saved: {proposalTitle(item.proposal).replace(/\?$/, "").toLowerCase()}.
      </p>
    );
  }

  return (
    <section className="mt-2 rounded-lg border border-gold-line bg-gold/[0.045] px-3 pt-2.5 pb-3" data-proposal="waiting" aria-label={proposalTitle(item.proposal)}>
      <p className="text-[13px] font-medium text-ink pointer-coarse:text-[14.5px]">{proposalTitle(item.proposal)}</p>
      <ProposalBody p={item.proposal} />
      {item.error && (
        <p role="alert" className="mt-2 text-[12px] text-gold">
          {item.error}
        </p>
      )}
      <div className="mt-2.5 flex gap-2">
        <button
          type="button"
          onClick={() => void confirm(messageId, item.id)}
          disabled={item.state === "saving"}
          className="inline-flex h-8 items-center gap-1.5 rounded-md bg-gold px-3 text-[13px] font-medium text-black outline-none focus-visible:ring-2 focus-visible:ring-white/70 disabled:opacity-50 pointer-coarse:h-10 pointer-coarse:text-[14.5px]"
        >
          <Check className="size-3.5" strokeWidth={2.4} />
          Confirm
        </button>
        <button
          type="button"
          onClick={() => dismiss(messageId, item.id)}
          disabled={item.state === "saving"}
          className="h-8 rounded-md px-3 text-[13px] text-ink-2 outline-none hover:bg-hover hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:h-10 pointer-coarse:text-[14.5px]"
        >
          Not now
        </button>
      </div>
    </section>
  );
}

function OpenButton({ target }: { target: OpenTarget }) {
  const openQuiz = useUI((s) => s.openQuiz);
  const openNotes = useUI((s) => s.openNotes);
  const openReview = useUI((s) => s.openReview);
  const label =
    target.kind === "quiz"
      ? `Start the quiz: ${target.title}`
      : target.kind === "review"
        ? `Review ${target.due} ${target.due === 1 ? "card" : "cards"}${target.title ? `: ${target.title}` : ""}`
        : "Make flashcards from your notes";
  const Icon = target.kind === "quiz" ? BookOpen : target.kind === "review" ? Repeat : Layers;
  function open() {
    if (target.kind === "quiz") openQuiz(target.deck_id);
    else if (target.kind === "review") openReview(target.deck_id);
    else openNotes({ topic: target.topic, assignmentId: target.assignment_id });
  }
  return (
    <button
      type="button"
      onClick={open}
      className="mt-2 flex w-full items-center gap-2 rounded-lg border border-gold-line px-3 py-2 text-left text-[13px] text-ink outline-none hover:bg-gold/[0.06] focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:py-2.5 pointer-coarse:text-[14.5px]"
    >
      <Icon className="size-[15px] shrink-0 text-gold" strokeWidth={1.7} />
      <span className="min-w-0 flex-1 truncate">{label}</span>
    </button>
  );
}

// ── The message box ────────────────────────────────────────────────────────

function Composer({ disabled }: { disabled: boolean }) {
  const busy = useAssistant((s) => s.busy);
  const ask = useAssistant((s) => s.ask);
  const stop = useAssistant((s) => s.stop);
  const [draft, setDraft] = useState("");
  const input = useRef<HTMLTextAreaElement>(null);

  function submit() {
    const question = draft.trim();
    if (!question || busy || disabled) return;
    ask({ text: question });
    setDraft("");
    if (input.current) input.current.style.height = "";
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
      className="shrink-0 px-3.5 pb-3"
    >
      <div className={cn("flex items-end gap-2 rounded-xl border border-line-strong bg-main px-3 py-2 focus-within:border-gold-line", disabled && "opacity-50")}>
        <textarea
          ref={input}
          aria-label="Message the assistant"
          placeholder={disabled ? "Turn on the assistant to ask" : "Ask about your work, or what to add"}
          rows={1}
          maxLength={4000}
          enterKeyHint="send"
          disabled={disabled}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            e.target.style.height = "";
            e.target.style.height = `${Math.min(e.target.scrollHeight, 140)}px`;
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              submit();
            }
          }}
          className="max-h-[140px] min-h-[24px] flex-1 resize-none bg-transparent py-0.5 text-[13.5px] leading-snug text-ink outline-none placeholder:text-ink-4 pointer-coarse:text-base"
        />
        {busy ? (
          <button
            type="button"
            onClick={stop}
            aria-label="Stop"
            className="grid size-[28px] shrink-0 place-items-center rounded-full bg-ink text-main outline-none focus-visible:ring-2 focus-visible:ring-gold/60 pointer-coarse:size-9"
          >
            <Square className="size-3 fill-current" />
          </button>
        ) : (
          <button
            type="submit"
            disabled={disabled || !draft.trim()}
            aria-label="Send"
            className="grid size-[28px] shrink-0 place-items-center rounded-full bg-gold text-black outline-none focus-visible:ring-2 focus-visible:ring-white/70 disabled:opacity-35 pointer-coarse:size-9"
          >
            <ArrowUp className="size-[15px]" strokeWidth={2.2} />
          </button>
        )}
      </div>
      <p className="mt-1.5 text-[10.5px] leading-snug text-ink-3 pointer-coarse:text-[11.5px]">
        AI can make mistakes; check what it says. Your question and whatever it looks up here to answer it go to Claude, by Anthropic. Nothing you write is kept on a server.
      </p>
    </form>
  );
}
