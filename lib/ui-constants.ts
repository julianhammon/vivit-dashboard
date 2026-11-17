// Shared by the UI store (client) and the root layout (server).
// Keep this file free of browser APIs and of "use client".

export const UI_STORAGE_KEY = "vivit.ui.v1";

export const SIDE = { min: 208, max: 400, initial: 252 } as const;
export const ASST = { min: 280, max: 480, initial: 332 } as const;

/** Must match the breakpoints in app/globals.css (.shell). */
export const BREAKPOINT = { md: 768, lg: 1024, xl: 1280 } as const;

export function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

/**
 * Runs in <head>, before the first paint, so a saved layout (collapsed panels,
 * custom widths) never flashes the default one on load. It only touches
 * attributes on <html>, which React leaves alone.
 */
export const layoutBootScript = `(function(){try{var d=document.documentElement,s=JSON.parse(localStorage.getItem(${JSON.stringify(
  UI_STORAGE_KEY,
)})||"{}");if(s.sideOpen===false)d.setAttribute("data-side","closed");if(s.asstOpen===false)d.setAttribute("data-asst","closed");if(typeof s.sideW==="number")d.style.setProperty("--side-w",Math.min(${SIDE.max},Math.max(${SIDE.min},s.sideW))+"px");if(typeof s.asstW==="number")d.style.setProperty("--asst-w",Math.min(${ASST.max},Math.max(${ASST.min},s.asstW))+"px")}catch(e){}})()`;
