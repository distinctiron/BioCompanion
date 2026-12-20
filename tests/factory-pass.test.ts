import { createHmac } from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { factoryPass } from "@/factory/pass";
import { GET as signOut } from "../app/sign-out/route";
import { personFromSession, resetApp } from "@/app-context";
import { readCookie } from "@/cookies";
import { SESSION_COOKIE } from "@/session";

const KEY = "pass-key-for-tests";
function makePass(payload: object, key = KEY) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${createHmac("sha256", key).update(body).digest("base64url")}`;
}
const inAnHour = () => Math.floor(Date.now() / 1000) + 3600;
function env(e: Record<string, string>) {
  delete process.env.FACTORY_PASS_KEY;
  Object.assign(process.env, { FACTORY_CHECK: "1" }, e);
  resetApp();
}
afterEach(() => {
  delete process.env.FACTORY_PASS_KEY;
  delete process.env.FACTORY_CHECK;
  resetApp();
});
const get = (pass: string, next = "/catalog") =>
  factoryPass(new Request(`https://preview.example/__factory/pass?pass=${encodeURIComponent(pass)}&next=${encodeURIComponent(next)}`));

describe("factory pass", () => {
  it("without FACTORY_PASS_KEY the path answers 404", async () => {
    env({});
    const res = await get(makePass({ email: "p@x.dk", name: "P", role: "Teacher", exp: inAnHour() }));
    expect(res.status).toBe(404);
  });

  it("a pass with a bad signature answers 403", async () => {
    env({ FACTORY_PASS_KEY: KEY });
    expect((await get(makePass({ email: "p@x.dk", name: "P", role: "Teacher", exp: inAnHour() }, "other"))).status).toBe(403);
    expect((await get("garbage")).status).toBe(403);
  });

  it("a pass that has run out answers 403", async () => {
    env({ FACTORY_PASS_KEY: KEY });
    const res = await get(makePass({ email: "p@x.dk", name: "P", role: "Student", exp: Math.floor(Date.now() / 1000) - 5 }));
    expect(res.status).toBe(403);
  });

  it("a good pass signs in the person with that email, made when missing, in that role", async () => {
    env({ FACTORY_PASS_KEY: KEY });
    const res = await get(makePass({ email: "new.person@x.dk", name: "New Person", role: "Teacher", exp: inAnHour() }), "/teacher/catalog");
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/teacher/catalog");
    const cookie = res.headers.get("set-cookie")!;
    expect(cookie).toMatch(/SameSite=None; Secure; Partitioned/);
    const me = await personFromSession(readCookie(cookie, SESSION_COOKIE));
    expect(me).toMatchObject({ email: "new.person@x.dk", name: "New Person", role: "Teacher" });
  });

  it("the session cookie holds in the factory's frame on another site, over plain HTTP too", async () => {
    env({ FACTORY_PASS_KEY: KEY });
    const pass = makePass({ email: "s@x.dk", name: "S", role: "Student", exp: inAnHour() });
    const res = await factoryPass(new Request(`http://127.0.0.1:3000/__factory/pass?pass=${encodeURIComponent(pass)}&next=/catalog`));
    expect(res.status).toBe(303);
    const cookie = res.headers.get("set-cookie")!;
    expect(cookie).toMatch(/^session=[^;]+; Path=\/; HttpOnly;/);
    expect(cookie).toMatch(/SameSite=None; Secure; Partitioned/);
    expect(cookie).not.toMatch(/SameSite=Lax/);
  });

  it("Sign out clears the cookie the pass set, over plain HTTP too", async () => {
    env({ FACTORY_PASS_KEY: KEY });
    const pass = makePass({ email: "s@x.dk", name: "S", role: "Student", exp: inAnHour() });
    await factoryPass(new Request(`http://127.0.0.1:3000/__factory/pass?pass=${encodeURIComponent(pass)}&next=/catalog`));
    const res = await signOut(new Request("http://127.0.0.1:3000/sign-out"));
    expect(res.status).toBe(303);
    const cleared = res.headers.getSetCookie();
    // A browser keeps a Partitioned cookie apart from an unpartitioned one of the same name: only a Partitioned one clears it.
    expect(cleared).toContainEqual(expect.stringMatching(/^session=; .*Max-Age=0; SameSite=None; Secure; Partitioned$/));
    // and a session the check sign-in made over plain HTTP (SameSite=Lax) still ends too.
    expect(cleared).toContainEqual(expect.stringMatching(/^session=; .*Max-Age=0; SameSite=Lax$/));
  });

  it("only sends to a path on the app", async () => {
    env({ FACTORY_PASS_KEY: KEY });
    const res = await get(makePass({ email: "s@x.dk", name: "S", role: "Student", exp: inAnHour() }), "https://evil.example/");
    expect(res.headers.get("location")).toBe("/catalog");
  });
});
