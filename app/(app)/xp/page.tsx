import type { Metadata } from "next";
import { ComingSoon } from "@/components/common/coming-soon";

export const metadata: Metadata = { title: "Campus XP" };

export default function XpPage() {
  return (
    <ComingSoon
      view="xp"
      milestone="Milestone 8"
      points={[
        "XP and levels for studying and finishing what you planned.",
        "Badges and weekly challenges.",
        "Worked out from your own activity. Grades never count.",
        "Shared rankings come later, only with the school's sign-off, and only for students who opt in.",
      ]}
    />
  );
}
