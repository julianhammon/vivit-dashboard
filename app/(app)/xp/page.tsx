import type { Metadata } from "next";
import { ComingSoon } from "@/components/common/coming-soon";

export const metadata: Metadata = { title: "Campus XP" };

export default function XpPage() {
  return (
    <ComingSoon
      view="xp"
      milestone="Later"
      points={[
        "XP for studying and finishing what you planned.",
        "Levels and badges.",
        "Weekly challenges.",
        "Shared rankings wait until this is more than a personal app. Grades never count.",
      ]}
    />
  );
}
