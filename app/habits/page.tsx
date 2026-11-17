import type { Metadata } from "next";
import { ComingSoon } from "@/components/common/coming-soon";

export const metadata: Metadata = { title: "Habits and goals" };

export default function HabitsPage() {
  return (
    <ComingSoon
      view="habits"
      milestone="Milestone 4"
      points={[
        "Daily habits you tick off, each with its own streak.",
        "A strength score beside the streak, so one missed day does not erase the work.",
        "Longer goals with milestones and progress.",
        "Habits that are about to break a streak show up under Needs attention.",
      ]}
    />
  );
}
