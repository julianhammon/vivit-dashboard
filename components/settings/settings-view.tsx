"use client";

import { useSyncExternalStore } from "react";
import { toast } from "sonner";
import { ActionButton } from "@/components/common/action-button";
import { ViewFrame } from "@/components/common/view-frame";
import { APP_VERSION } from "@/lib/app";
import { isIos, isStandalone, subscribeToDisplayMode } from "@/lib/device";
import { useUI } from "@/lib/ui-store";

type InstallState = "unknown" | "installed" | "ios-browser" | "browser";

function installState(): InstallState {
  if (isStandalone()) return "installed";
  return isIos() ? "ios-browser" : "browser";
}

export function SettingsView() {
  const install = useSyncExternalStore<InstallState>(subscribeToDisplayMode, installState, () => "unknown");
  const resetLayout = useUI((s) => s.resetLayout);

  return (
    <ViewFrame view="settings">
      <div className="mx-auto max-w-[620px] md:py-4">
        <h1 className="font-display text-[34px] leading-[1.1] font-medium md:text-[38px]">Settings</h1>

        <Section title="On your phone" badge={install === "installed" ? "Installed" : undefined}>
          {install === "installed" ? (
            <Row label="Home Screen">VIVIT is running as an app from your Home Screen.</Row>
          ) : (
            <>
              <Row label="iPhone and iPad">
                Open this page in Safari, tap <b className="font-medium text-ink">Share</b>, then{" "}
                <b className="font-medium text-ink">Add to Home Screen</b>. It opens full screen with its own icon, like
                any other app.
              </Row>
              <Row label="Android">
                Open the browser menu and choose <b className="font-medium text-ink">Install app</b> or{" "}
                <b className="font-medium text-ink">Add to Home screen</b>.
              </Row>
            </>
          )}
        </Section>

        <Section title="Notifications" badge="Milestone 3">
          <Row label="Status">
            Not set up yet. On an iPhone, notifications only work once the app is on the Home Screen
            {install === "installed" ? ", which it is." : ", so do that first."}
          </Row>
        </Section>

        <Section title="Layout">
          <Row
            label="Panels and tabs"
            action={
              <ActionButton
                onClick={() => {
                  resetLayout();
                  toast("Layout reset");
                }}
              >
                Reset
              </ActionButton>
            }
          >
            Put the sidebar, the assistant and the open tabs back to how they started.
          </Row>
          <Row label="Shortcuts">
            <kbd className="font-sans text-ink">Ctrl K</kbd> search and commands,{" "}
            <kbd className="font-sans text-ink">Ctrl B</kbd> sidebar, <kbd className="font-sans text-ink">Ctrl J</kbd>{" "}
            assistant.
          </Row>
        </Section>

        <Section title="About">
          <Row label="Version">{APP_VERSION} · Milestone 1, foundation</Row>
          <Row label="Your data">
            Everything on screen is sample data. Nothing you do here is saved yet. Your own data arrives with accounts in
            Milestone 2.
          </Row>
        </Section>
      </div>
    </ViewFrame>
  );
}

function Section({ title, badge, children }: { title: string; badge?: string; children: React.ReactNode }) {
  return (
    <section className="mt-6 rounded-lg border border-line bg-panel">
      <header className="flex h-10 items-center justify-between border-b border-line px-3.5">
        <h2 className="font-display text-[17px] leading-none font-medium">{title}</h2>
        {badge && <span className="label-caps text-gold">{badge}</span>}
      </header>
      <div className="divide-y divide-line">{children}</div>
    </section>
  );
}

function Row({ label, action, children }: { label: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-4 px-3.5 py-3">
      <div className="min-w-0 flex-1">
        <div className="text-[13.5px] font-medium pointer-coarse:text-[15px]">{label}</div>
        <div className="mt-0.5 text-[13px] leading-snug text-ink-2 pointer-coarse:text-[14.5px]">{children}</div>
      </div>
      {action}
    </div>
  );
}
