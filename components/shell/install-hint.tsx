"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Download, Share, X } from "lucide-react";
import { isIos, isStandalone, subscribeToDisplayMode } from "@/lib/device";

const DISMISS_KEY = "vivit.install-hint.dismissed";

/** Chrome's install prompt, which a site may hold on to and show when asked. */
type InstallPrompt = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: "accepted" | "dismissed" }> };

function dismissedBefore(): boolean {
  try {
    return window.localStorage.getItem(DISMISS_KEY) === "1";
  } catch {
    return true;
  }
}

function iosOffer(): boolean {
  return isIos() && !isStandalone() && !dismissedBefore();
}

/**
 * How to put VIVIT on the Home Screen, shown until it is installed or
 * dismissed. On an iPhone or iPad there is no install prompt a site can
 * trigger, so it says where to tap. Where the browser offers one (Chrome on
 * Android, Edge and Chrome on a laptop), it is one tap: Install.
 */
export function InstallHint() {
  const ios = useSyncExternalStore(subscribeToDisplayMode, iosOffer, () => false);
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    function onPrompt(event: Event) {
      // Keep the browser's own mini-banner away; the bar below offers it instead.
      event.preventDefault();
      if (!dismissedBefore()) setPrompt(event as InstallPrompt);
    }
    function onInstalled() {
      setPrompt(null);
    }
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  if (dismissed || (!ios && !prompt)) return null;

  function dismiss() {
    try {
      window.localStorage.setItem(DISMISS_KEY, "1");
    } catch {
      // Not being able to remember the dismissal is fine.
    }
    setDismissed(true);
  }

  async function install() {
    if (!prompt) return;
    await prompt.prompt();
    const { outcome } = await prompt.userChoice;
    // The browser offers its prompt once; after an answer it is spent either way.
    setPrompt(null);
    if (outcome === "dismissed") dismiss();
  }

  return (
    <div className="flex shrink-0 items-center gap-3 border-b border-gold-line bg-gold/[0.06] py-1 pr-1 pl-4 text-[13.5px]" data-install-hint>
      {ios ? (
        <>
          <Share className="size-[18px] shrink-0 text-gold" strokeWidth={1.7} />
          <p className="min-w-0 flex-1 leading-snug">
            Put VIVIT on your Home Screen: tap <b className="font-medium">Share</b>, then <b className="font-medium">Add to Home Screen</b>.
          </p>
        </>
      ) : (
        <>
          <Download className="size-[18px] shrink-0 text-gold" strokeWidth={1.7} />
          <p className="min-w-0 flex-1 leading-snug">Install VIVIT as an app, with its own icon. It works offline.</p>
          <button
            type="button"
            onClick={install}
            className="h-9 shrink-0 rounded-md bg-gold px-3.5 text-[13.5px] font-medium text-black outline-none focus-visible:ring-2 focus-visible:ring-white/70"
          >
            Install
          </button>
        </>
      )}
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss"
        className="grid size-11 shrink-0 place-items-center rounded-full text-ink-2 outline-none focus-visible:ring-2 focus-visible:ring-gold/60"
      >
        <X className="size-[18px]" strokeWidth={1.7} />
      </button>
    </div>
  );
}
