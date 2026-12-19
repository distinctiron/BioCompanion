import { afterEach, describe, expect, it } from "vitest";
import { checkSignIn } from "@/check/sign-in";
import { resetApp, personFromSession } from "@/app-context";
import { readCookie } from "@/cookies";
import { SESSION_COOKIE } from "@/session";

function withEnv(env: Record<string, string | undefined>) {
  for (const k of ["FACTORY_CHECK", "FACTORY_PASS_KEY", "DATABASE_URL", "BLOB_READ_WRITE_TOKEN", "RESEND_API_KEY", "AI_GATEWAY_API_KEY", "SESSION_SECRET", "TEACHER_EMAIL"]) delete process.env[k];
  Object.assign(process.env, env);
  resetApp();
}
const live = { DATABASE_URL: "postgres://x@localhost:1/none", BLOB_READ_WRITE_TOKEN: "b", RESEND_API_KEY: "r", AI_GATEWAY_API_KEY: "a", SESSION_SECRET: "s".repeat(32), TEACHER_EMAIL: "t@school.dk" };

afterEach(() => withEnv({}));

describe("check sign-in", () => {
  it("outside check mode it does not exist", async () => {
    withEnv(live);
    const res = await checkSignIn(new Request("http://localhost/__check/sign-in?role=Teacher&next=/"));
    expect(res.status).toBe(404);
  });

  it.each([["Student"], ["Teacher"]])("in check mode signs in as the seeded %s and goes to next", async (role) => {
    withEnv({ FACTORY_CHECK: "1" });
    const res = await checkSignIn(new Request(`http://localhost/__check/sign-in?role=${role}&next=/somewhere?x=1`));
    expect(res.status).toBe(303);
    // A path, not an address: the browser stays on the origin it used, the one that holds the cookie
    // (behind the factory's proxy the server's own idea of its address is another origin).
    expect(res.headers.get("location")).toBe("/somewhere?x=1");
    const cookie = res.headers.get("set-cookie")!;
    const me = await personFromSession(readCookie(cookie, SESSION_COOKIE));
    expect(me?.role).toBe(role);
  });

  // On a preview each server instance starts its own check database: a session signed on one
  // must still name the seeded person on the next, or every page after sign-in shows Login.
  it.each([["Student"], ["Teacher"]])("the seeded %s's session holds on a freshly started instance", async (role) => {
    withEnv({ FACTORY_CHECK: "1" });
    const res = await checkSignIn(new Request(`http://localhost/__check/sign-in?role=${role}&next=/`));
    const session = readCookie(res.headers.get("set-cookie")!, SESSION_COOKIE);
    withEnv({ FACTORY_CHECK: "1" });
    const me = await personFromSession(session);
    expect(me?.role).toBe(role);
  });

  it("the seeded Subjects keep their ids on a freshly started instance", async () => {
    const { openCheckDatabase } = await import("@/db/database");
    const { catalog } = await import("@/catalog");
    const ids = async () => (await catalog(await openCheckDatabase()).all()).map((s) => s.id).sort();
    expect(await ids()).toEqual(await ids());
  });

  it("never sends anyone off the app", async () => {
    withEnv({ FACTORY_CHECK: "1" });
    const res = await checkSignIn(new Request("http://localhost/__check/sign-in?role=Student&next=//evil.example/x"));
    expect(res.headers.get("location")).toBe("/catalog");
  });

  it("refuses a role the plan does not have", async () => {
    withEnv({ FACTORY_CHECK: "1" });
    const res = await checkSignIn(new Request("http://localhost/__check/sign-in?role=Admin"));
    expect(res.status).toBe(400);
  });

  it("over HTTPS the cookie holds inside the factory's frame", async () => {
    withEnv({ FACTORY_CHECK: "1" });
    const res = await checkSignIn(new Request("https://preview.example/__check/sign-in?role=Student&next=/"));
    expect(res.headers.get("set-cookie")).toMatch(/SameSite=None; Secure; Partitioned/);
  });
});
