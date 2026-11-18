import type { Metadata } from "next";
import { ComingSoon } from "@/components/common/coming-soon";

export const metadata: Metadata = { title: "Campus Social" };

export default function SocialPage() {
  return (
    <ComingSoon
      view="social"
      milestone="Milestone 10"
      points={[
        "Polls, announcements, club and sports news, and student events.",
        "Interest groups.",
        "Reporting and moderation from the first day.",
        "It needs the school's sign-off first, because it involves student privacy.",
      ]}
    />
  );
}
