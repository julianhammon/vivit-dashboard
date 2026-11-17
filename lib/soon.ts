"use client";

import { toast } from "sonner";

/** Honest feedback for a control whose feature is not built yet. */
export function soon(what: string, when = "a later milestone"): void {
  toast(`${what} is not built yet`, {
    description: `It arrives in ${when}. What you see now is a preview with sample data.`,
  });
}
