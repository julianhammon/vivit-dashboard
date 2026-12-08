"use client";

import { create } from "zustand";
import { OPEN_CODE } from "@/lib/assistant/open-code";

// The two things every AI request carries from this device: an access code,
// and a random id for the device, which the server uses to count today's
// requests. Every device starts with the code built into the app, so there is
// nothing to type. One that was handed out and typed in is kept in this
// browser's storage and used instead.

const CODE_KEY = "vivit.assistant.code";
const DEVICE_KEY = "vivit.device";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

let fallbackDevice: string | null = null;

/** This device's id, made the first time it is needed. */
export function deviceId(): string {
  try {
    let id = window.localStorage.getItem(DEVICE_KEY);
    if (!id || !UUID.test(id)) {
      id = crypto.randomUUID();
      window.localStorage.setItem(DEVICE_KEY, id);
    }
    return id;
  } catch {
    // Storage blocked: an id for this visit only.
    fallbackDevice ??= crypto.randomUUID();
    return fallbackDevice;
  }
}

function loadCode(): string {
  try {
    return window.localStorage.getItem(CODE_KEY) || OPEN_CODE;
  } catch {
    return OPEN_CODE;
  }
}

type AccessState = {
  /** The access code: the built-in one, or one typed in. Null after the server turns it down, which brings up the code screen. */
  code: string | null;
  setCode: (code: string | null) => void;
};

export const useAccess = create<AccessState>()((set) => ({
  code: OPEN_CODE,
  setCode: (code) => {
    try {
      if (code) window.localStorage.setItem(CODE_KEY, code);
      else window.localStorage.removeItem(CODE_KEY);
    } catch {
      // Kept for this visit only.
    }
    set({ code });
  },
}));

if (typeof window !== "undefined") useAccess.setState({ code: loadCode() });

/** Why the server turned a request away, when it did. */
export type Refusal = { error: string; reason?: "setup" | "code" | "device" | "limit" | "budget" };

/**
 * POSTs to one of the AI routes with the code and device id. A wrong code
 * clears the saved one, so the panel asks for it again.
 */
export async function postAI(path: string, body: Record<string, unknown>, signal?: AbortSignal): Promise<Response> {
  const res = await fetch(path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...body, code: useAccess.getState().code, device: deviceId() }),
    signal,
  });
  if (res.status === 401) useAccess.getState().setCode(null);
  return res;
}

/** The error a refused or failed request should show. */
export async function refusalOf(res: Response, fallback = "The assistant did not answer. Try again."): Promise<Refusal> {
  const body = (await res.json().catch(() => null)) as Refusal | null;
  return { error: body?.error ?? fallback, reason: body?.reason };
}
