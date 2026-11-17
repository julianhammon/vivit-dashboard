import type { Metadata } from "next";
import { ComingSoon } from "@/components/common/coming-soon";

export const metadata: Metadata = { title: "Study Arena" };

export default function StudyPage() {
  return (
    <ComingSoon
      view="study"
      milestone="Milestone 8"
      points={[
        "Flashcards and practice quizzes made from your own notes.",
        "Spaced repetition that schedules each card for when you are about to forget it.",
        "Focus sessions with a timer.",
        "A countdown and a mastery score for every test.",
      ]}
    />
  );
}
