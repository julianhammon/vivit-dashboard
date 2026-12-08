// The access code every device starts with, so the AI works for anyone who
// opens the app with nothing to type (Julian's decision, 2026-12-08). It is
// public on purpose: it is in the page's own code. What still guards the AI
// is on the server: the daily limit for each device and each network, and the
// monthly cap in dollars. Setting ASSISTANT_OPEN to "off" on the server stops
// accepting it, and the app goes back to asking for a code that was handed out.

export const OPEN_CODE = "VIVIT-OPEN";
