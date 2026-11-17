import type { Metadata, Viewport } from "next";
import { EB_Garamond, Inter } from "next/font/google";
import { AppShell } from "@/components/shell/app-shell";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { layoutBootScript } from "@/lib/ui-constants";
import "./globals.css";

// Self-hosted by next/font: no request leaves for Google at runtime.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], display: "swap" });
const garamond = EB_Garamond({ variable: "--font-garamond", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: { default: "VIVIT", template: "%s · VIVIT" },
  description: "A student life dashboard for Centennial Academy: school, homework, fitness and goals in one place.",
  applicationName: "VIVIT",
  // Opens full screen from the iPhone Home Screen, below a solid black status bar.
  // Not "black-translucent": current iOS sizes a translucent-status-bar web app
  // 59pt short and paints the leftover strip at the bottom itself, out of reach
  // of the page (WebKit bug 301994), and blurs whatever sits under the status
  // bar. With a solid bar the app starts below it and reaches the bottom edge.
  appleWebApp: { capable: true, title: "VIVIT", statusBarStyle: "black" },
  formatDetection: { telephone: false, date: false, address: false, email: false },
  // A school project, not public yet: keep it out of search engines.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  // The header and tab bar colour, so browser toolbars and any edge iOS paints itself match them.
  themeColor: "#0d0d0d",
  colorScheme: "dark",
  width: "device-width",
  initialScale: 1,
  // Draw under the notch and home indicator; the shell pads itself with safe-area insets.
  viewportFit: "cover",
  // On Android the page shrinks above the keyboard, so a field being typed in stays in view.
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${inter.variable} ${garamond.variable} dark`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: layoutBootScript }} />
      </head>
      <body>
        <TooltipProvider delay={350}>
          <AppShell>{children}</AppShell>
        </TooltipProvider>
        <Toaster theme="dark" position="top-center" />
      </body>
    </html>
  );
}
