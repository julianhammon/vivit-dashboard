import type { Metadata } from "next";
import { ComingSoon } from "@/components/common/coming-soon";

export const metadata: Metadata = { title: "Level Up" };

export default function LevelUpPage() {
  return (
    <ComingSoon
      view="level-up"
      milestone="Milestone 7"
      points={[
        "Workouts and sleep, logged in a few taps.",
        "Your habits' history over months, not just the last two weeks.",
        "Savings goals and personal projects.",
        "Charts only you can see.",
      ]}
    />
  );
}
