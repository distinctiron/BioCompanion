import { describe, expect, it } from "vitest";
import { isLoopback, studioRequest } from "../scripts/local-server";

describe("the local server in front of the app", () => {
  it("knows this computer's own addresses", () => {
    for (const a of ["127.0.0.1", "::1", "::ffff:127.0.0.1"]) expect(isLoopback(a)).toBe(true);
    for (const a of ["192.168.1.20", "10.0.0.5", "::ffff:192.168.1.20", undefined]) expect(isLoopback(a)).toBe(false);
  });
  it("knows a request for the studio", () => {
    expect(studioRequest("/studio")).toBe(true);
    expect(studioRequest("/studio/api/generate?x=1")).toBe(true);
    expect(studioRequest("/studios")).toBe(false);
    expect(studioRequest("/catalog")).toBe(false);
  });
});
