import { describe, expect, it } from "vitest";
import { cookieHeader, isHttps } from "@/session";

const draft = (https: boolean, framed: boolean) =>
  cookieHeader("exercise-draft", "v", { path: "/teacher", maxAge: 60, https, framed });

describe("a short-lived cookie (the editor's draft)", () => {
  it("in production over HTTPS is SameSite=Lax and Secure, never framing-friendly", () => {
    const c = draft(true, false);
    expect(c).toBe("exercise-draft=v; Path=/teacher; HttpOnly; Max-Age=60; SameSite=Lax; Secure");
    expect(c).not.toMatch(/SameSite=None|Partitioned/);
  });

  it("in production over HTTP is SameSite=Lax without Secure", () => {
    expect(draft(false, false)).toBe("exercise-draft=v; Path=/teacher; HttpOnly; Max-Age=60; SameSite=Lax");
  });

  it("inside the factory's frame over HTTPS holds in a frame on another site", () => {
    expect(draft(true, true)).toBe("exercise-draft=v; Path=/teacher; HttpOnly; Max-Age=60; SameSite=None; Secure; Partitioned");
  });

  it("inside the factory's frame over HTTP stays SameSite=Lax", () => {
    expect(draft(false, true)).toBe("exercise-draft=v; Path=/teacher; HttpOnly; Max-Age=60; SameSite=Lax");
  });
});

describe("isHttps", () => {
  it("takes the first of a forwarded proto list", () => {
    expect(isHttps(new Request("http://x/", { headers: { "x-forwarded-proto": "https, http" } }))).toBe(true);
    expect(isHttps(new Request("https://x/", { headers: { "x-forwarded-proto": "http,https" } }))).toBe(false);
  });

  it("falls back to the request's own protocol", () => {
    expect(isHttps(new Request("https://x/"))).toBe(true);
    expect(isHttps(new Request("http://x/"))).toBe(false);
  });
});
