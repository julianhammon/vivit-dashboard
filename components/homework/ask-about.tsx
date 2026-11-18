"use client";

import { BookOpen, Clock, Layers, ListTree, Sparkles } from "lucide-react";
import { FieldLabel } from "@/components/common/field";
import { useAssistant } from "@/lib/assistant/store";
import { useCourses } from "@/lib/data/courses";
import { useDecks } from "@/lib/data/study";
import type { Assignment } from "@/lib/data/types";
import { formatShortDate } from "@/lib/dates";
import { fromISODate } from "@/lib/domain/local-date";
import { useUI } from "@/lib/ui-store";

const chip =
  "inline-flex h-8 items-center gap-1.5 rounded-full border border-line-strong px-3 text-[12.5px] text-ink-2 outline-none hover:border-gold-line hover:text-ink focus-visible:ring-2 focus-visible:ring-gold/50 pointer-coarse:h-10 pointer-coarse:text-[14px] [&_svg]:size-3.5 [&_svg]:text-gold";

/**
 * The assistant's actions on one assignment: break it into steps or estimate
 * it, and for a test, make flashcards or take the quiz. Asking closes the
 * editor and shows the answer in the assistant.
 */
export function AskAbout({ item, onClose }: { item: Assignment; onClose: () => void }) {
  const ask = useAssistant((s) => s.ask);
  const showAssistant = useUI((s) => s.showAssistant);
  const openNotes = useUI((s) => s.openNotes);
  const openQuiz = useUI((s) => s.openQuiz);
  const decks = useDecks();
  const courses = useCourses();
  const isTest = item.kind === "test" || item.kind === "quiz";
  const deck = isTest ? decks.data?.find((d) => d.assignment_id === item.id) : undefined;

  function send(text: string) {
    onClose();
    showAssistant();
    ask({ text, focus: item.id });
  }

  function flashcards() {
    const course = courses.data?.find((c) => c.id === item.course_id)?.name;
    const date = item.due_date ? formatShortDate(fromISODate(item.due_date)) : null;
    onClose();
    openNotes({ topic: [item.title, [course, date].filter(Boolean).join(" ")].filter(Boolean).join(", "), assignmentId: item.id });
  }

  return (
    <div>
      <FieldLabel hint="AI">
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="size-3.5 text-gold" strokeWidth={1.8} />
          Ask the assistant
        </span>
      </FieldLabel>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={chip} onClick={() => send(`Break “${item.title}” into steps.`)}>
          <ListTree />
          Break into steps
        </button>
        <button type="button" className={chip} onClick={() => send(`How long will “${item.title}” take? Suggest an estimate.`)}>
          <Clock />
          Estimate the time
        </button>
        {isTest &&
          (deck ? (
            <button
              type="button"
              className={chip}
              onClick={() => {
                onClose();
                openQuiz(deck.id);
              }}
            >
              <BookOpen />
              Quiz me
            </button>
          ) : (
            <button type="button" className={chip} onClick={flashcards}>
              <Layers />
              Make flashcards
            </button>
          ))}
      </div>
    </div>
  );
}
