import { describe, expect, it, vi } from "vitest";

// The gate's code check, on its own. "server-only" refuses to load outside a
// server build, so the test stands it in.
vi.mock("server-only", () => ({}));

const { codeMatches, normalizeCode, verdict } = await import("@/lib/server/usage");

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

describe("the code every device starts with", () => {
  it("is accepted, however it is typed, with or without codes handed out", () => {
    expect(verdict("VIVIT-OPEN", "VIVIT-K7M4QX", undefined)).toBe("yes");
    expect(verdict(" vivit-open ", "", undefined)).toBe("yes");
  });

  it("can be switched off, which is not a wrong guess; handed-out codes still work", () => {
    expect(verdict("VIVIT-OPEN", "VIVIT-K7M4QX", "off")).toBe("closed");
    expect(verdict("VIVIT-OPEN", "VIVIT-K7M4QX", " OFF ")).toBe("closed");
    expect(verdict("VIVIT-K7M4QX", "VIVIT-K7M4QX", "off")).toBe("yes");
  });

  it("turns down a wrong code or none, open or not", () => {
    expect(verdict("VIVIT-NOPE", "VIVIT-K7M4QX", undefined)).toBe("no");
    expect(verdict(undefined, "VIVIT-K7M4QX", undefined)).toBe("no");
    expect(verdict(null, "VIVIT-K7M4QX", "off")).toBe("no");
  });
});
