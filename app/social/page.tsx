import type { Metadata } from "next";
import { ComingSoon } from "@/components/common/coming-soon";

export const metadata: Metadata = { title: "Campus Social" };

export default function SocialPage() {
  return (
    <ComingSoon
      view="social"
      milestone="Later"
      points={[
        "Polls, announcements, events and interest groups.",
        "This is the school-wide part of the idea. It stays parked while VIVIT is a personal app.",
      ]}
    />
  );
}
