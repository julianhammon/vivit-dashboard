import type { Metadata } from "next";
import { LevelUpView } from "@/components/level-up/level-up-view";

export const metadata: Metadata = { title: "Level Up" };

export default function LevelUpPage() {
  return <LevelUpView />;
}
