import { AppShell } from "@/components/shell/app-shell";

// Every view inside the app's frame. First-time setup sits outside it.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
