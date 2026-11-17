import type { Metadata } from "next";
import { ComingSoon } from "@/components/common/coming-soon";

export const metadata: Metadata = { title: "Homework" };

export default function HomeworkPage() {
  return (
    <ComingSoon
      view="homework"
      milestone="Milestone 2"
      points={[
        "Add an assignment in a few seconds, with a date picker or by typing “chem lab due friday 5pm”.",
        "Complete, undo, edit and delete.",
        "See everything by due date or by course.",
        "Overdue, Today and Coming up worked out by fixed rules you can read.",
        "Saved to your account, so your phone and your laptop always agree.",
      ]}
    />
  );
}
