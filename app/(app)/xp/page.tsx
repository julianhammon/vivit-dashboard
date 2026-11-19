import type { Metadata } from "next";
import { XpView } from "@/components/xp/xp-view";

export const metadata: Metadata = { title: "Campus XP" };

export default function XpPage() {
  return <XpView />;
}
