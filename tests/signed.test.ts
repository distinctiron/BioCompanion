import { describe, expect, it } from "vitest";
import { openSigned, sealSigned } from "@/signed";

const now = 1_800_000_000_000;
const inAnHour = now / 1000 + 3600;

describe("signed tokens", () => {
  it("opens what it sealed with the same key", () => {
    expect(openSigned(sealSigned({ pid: "a", exp: inAnHour }, "k"), "k", now)).toEqual({ pid: "a", exp: inAnHour });
  });
  it("refuses another key, a changed body, a run-out token and junk", () => {
    const token = sealSigned({ pid: "a", exp: inAnHour }, "k");
    expect(openSigned(token, "other", now)).toBeUndefined();
    const [, mac] = token.split(".");
    expect(openSigned(`${Buffer.from(JSON.stringify({ pid: "b", exp: inAnHour })).toString("base64url")}.${mac}`, "k", now)).toBeUndefined();
    expect(openSigned(sealSigned({ pid: "a", exp: now / 1000 }, "k"), "k", now)).toBeUndefined();
    expect(openSigned(undefined, "k", now)).toBeUndefined();
    expect(openSigned("nonsense", "k", now)).toBeUndefined();
  });
});
