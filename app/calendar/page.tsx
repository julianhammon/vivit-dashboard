import type { Metadata } from "next";
import { ComingSoon } from "@/components/common/coming-soon";

export const metadata: Metadata = { title: "Calendar" };

export default function CalendarPage() {
  return (
    <ComingSoon
      view="calendar"
      milestone="Milestone 6"
      points={[
        "Month and week views with assignments and tests on the right days.",
        "Tap a day to add something due then.",
        "Drag an item to another day to reschedule it.",
        "Countdowns to each test.",
      ]}
    />
  );
}
