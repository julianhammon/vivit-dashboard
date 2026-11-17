import type { Metadata } from "next";
import { ComingSoon } from "@/components/common/coming-soon";

export const metadata: Metadata = { title: "Level Up" };

export default function LevelUpPage() {
  return (
    <ComingSoon
      view="level-up"
      milestone="Milestone 4"
      points={[
        "Calories, protein, carbs and fat for the day, against targets you set.",
        "Take a photo of a meal with the built-in camera and get an estimate you can correct.",
        "Search foods or scan a barcode for exact numbers.",
        "Weight log with a trend line that smooths out daily swings.",
        "Workouts and sleep alongside it.",
      ]}
    />
  );
}
