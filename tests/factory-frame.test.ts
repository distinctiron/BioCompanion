import { afterEach, describe, expect, it } from "vitest";
import { readFile } from "node:fs/promises";
import { factoryOverlay } from "@/factory/overlay";
import { proxy } from "../proxy";

function env(e: Record<string, string>) {
  delete process.env.FACTORY_CHECK;
  delete process.env.FACTORY_PASS_KEY;
  Object.assign(process.env, e);
}
afterEach(() => env({}));
import { NextRequest } from "next/server";
const page = () => new NextRequest("http://localhost/login");

describe("the factory's overlay and frame", () => {
  it("in check mode serves factory/overlay.js as text/javascript", async () => {
    env({ FACTORY_CHECK: "1" });
    const res = await factoryOverlay();
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toMatch(/^text\/javascript/);
    expect(await res.text()).toBe(await readFile("factory/overlay.js", "utf8"));
  });

  it("with a pass key, outside check mode, serves it too", async () => {
    env({ FACTORY_PASS_KEY: "k" });
    expect((await factoryOverlay()).status).toBe(200);
  });

  it("outside check mode and without a pass key the path answers 404", async () => {
    env({});
    expect((await factoryOverlay()).status).toBe(404);
  });

  it("in check mode a page may be framed on another site", () => {
    env({ FACTORY_CHECK: "1" });
    const res = proxy(page());
    expect(res.headers.get("x-frame-options")).toBeNull();
    expect(res.headers.get("content-security-policy") ?? "").not.toMatch(/frame-ancestors '(none|self)'/);
  });

  it("in production a page may not be framed by another site", () => {
    env({});
    const res = proxy(page());
    expect(res.headers.get("x-frame-options")).toBe("SAMEORIGIN");
    expect(res.headers.get("content-security-policy")).toContain("frame-ancestors 'self'");
  });
});
