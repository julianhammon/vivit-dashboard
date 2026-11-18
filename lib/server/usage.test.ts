import { describe, expect, it, vi } from "vitest";

// The gate's code check, on its own. "server-only" refuses to load outside a
// server build, so the test stands it in.
vi.mock("server-only", () => ({}));

const { codeMatches, normalizeCode } = await import("@/lib/server/usage");

describe("access codes", () => {
  it("ignores case and spaces", () => {
    expect(normalizeCode(" vivit-k7m4 qx ")).toBe("VIVIT-K7M4QX");
  });

  it("matches any of the configured codes", () => {
    expect(codeMatches("vivit-k7m4qx", "VIVIT-K7M4QX")).toBe(true);
    expect(codeMatches("TORCH-22AB", "VIVIT-K7M4QX, TORCH-22AB")).toBe(true);
  });

  it("turns down a wrong code, an empty code, and any code when none is configured", () => {
    expect(codeMatches("VIVIT-K7M4QY", "VIVIT-K7M4QX")).toBe(false);
    expect(codeMatches("", "VIVIT-K7M4QX")).toBe(false);
    expect(codeMatches("VIVIT-K7M4QX", "")).toBe(false);
    expect(codeMatches("VIVIT-K7M4QX", " , ")).toBe(false);
  });
});
