import { describe, expect, it } from "vitest";
import { CHECK_LAYOUT_FAILS_PATH, LAYOUT_FAILS_HEADER, markLayoutFailure } from "@/check/layout-fails";

describe("making the shared layout fail on purpose", () => {
  it("happens only in check mode, only for its own path", () => {
    const h = new Headers();
    markLayoutFailure(h, CHECK_LAYOUT_FAILS_PATH, true);
    expect(h.get(LAYOUT_FAILS_HEADER)).toBe("1");
    const other = new Headers();
    markLayoutFailure(other, "/catalog", true);
    expect(other.has(LAYOUT_FAILS_HEADER)).toBe(false);
  });

  it("outside check mode never happens, even when the client sends the header", () => {
    const h = new Headers({ [LAYOUT_FAILS_HEADER]: "1" });
    markLayoutFailure(h, CHECK_LAYOUT_FAILS_PATH, false);
    expect(h.has(LAYOUT_FAILS_HEADER)).toBe(false);
  });
});
