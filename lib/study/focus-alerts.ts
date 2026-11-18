"use client";

// What happens when a focus session or a break is up: a short soft chime, a
// buzz where the phone can, and a system notification when the student has
// allowed them. Plus the bookkeeping that makes it happen once per session in
// a tab, on a page that saw the session running, even though the timer pill
// is drawn in two places.

const NOTICED_KEY = "vivit.focus.noticed";
const seenRunning = new Set<string>();
const claimedHere = new Set<string>();

/** Remembers that this page saw a session running, so its end is news here. */
export function markSeenRunning(id: string): void {
  seenRunning.add(id);
}

export function sawRunning(id: string): boolean {
  return seenRunning.has(id);
}

/** True the first time a session's end is claimed in this tab, false after. */
export function claimEnd(id: string): boolean {
  if (claimedHere.has(id)) return false;
  claimedHere.add(id);
  try {
    const ids = JSON.parse(window.sessionStorage.getItem(NOTICED_KEY) ?? "[]") as string[];
    if (ids.includes(id)) return false;
    window.sessionStorage.setItem(NOTICED_KEY, JSON.stringify([...ids.slice(-20), id]));
  } catch {
    // Storage unavailable: the in-memory set still keeps it to once.
  }
  return true;
}

/** Two soft notes, rising. Quiet, so it is not alarming in a library. */
export function chime(): void {
  try {
    const Context = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Context) return;
    const ctx = new Context();
    [880, 1320].forEach((frequency, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const at = ctx.currentTime + i * 0.22;
      osc.type = "sine";
      osc.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, at);
      gain.gain.exponentialRampToValueAtTime(0.16, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.5);
      osc.connect(gain).connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.55);
    });
    window.setTimeout(() => void ctx.close(), 1500);
  } catch {
    // No sound where audio is not allowed; the toast still shows.
  }
}

export function buzz(): void {
  try {
    navigator.vibrate?.([200, 100, 200]);
  } catch {
    // Not every device can.
  }
}

/** A system notification, if the student allowed them. Through the service worker where there is one, as phones need. */
export async function notify(title: string, body: string): Promise<void> {
  try {
    if (!("Notification" in window) || Notification.permission !== "granted") return;
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration) await registration.showNotification(title, { body, icon: "/icons/icon-192.png", tag: "vivit-focus" });
    else new Notification(title, { body, icon: "/icons/icon-192.png" });
  } catch {
    // Notifications are a nicety; the toast and chime still happen.
  }
}

/** Asks once, when a session is started (a tap), never on page load. */
export function askToNotify(): void {
  try {
    if ("Notification" in window && Notification.permission === "default") void Notification.requestPermission();
  } catch {
    // Some browsers have no notifications at all.
  }
}
