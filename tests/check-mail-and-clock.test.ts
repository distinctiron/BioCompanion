import { afterEach, describe, expect, it, vi } from "vitest";
import { checkClock, checkInbox } from "@/check/mail-and-clock";
import { app, now, resetApp } from "@/app-context";

const live = { DATABASE_URL: "postgres://x@localhost:1/none", BLOB_READ_WRITE_TOKEN: "b", RESEND_API_KEY: "r", AI_GATEWAY_API_KEY: "a", SESSION_SECRET: "s".repeat(32), TEACHER_EMAIL: "t@school.dk" };
function withEnv(env: Record<string, string | undefined>) {
  for (const k of ["FACTORY_CHECK", ...Object.keys(live)]) delete process.env[k];
  Object.assign(process.env, env);
  resetApp();
}
afterEach(() => withEnv({}));

describe("the check inbox and clock", () => {
  it("outside check mode neither exists", async () => {
    withEnv(live);
    expect(await checkInbox()).toBeUndefined();
    expect((await checkClock(new Request("http://localhost/__check/clock?minutes=31"))).status).toBe(404);
  });

  it("in check mode the inbox shows what was sent, newest first, and the clock moves ahead", async () => {
    withEnv({ FACTORY_CHECK: "1" });
    const { services } = await app();
    await services.email.send({ to: "a@x.dk", subject: "First", text: "1" });
    await services.email.send({ to: "a@x.dk", subject: "Second", text: "2" });
    expect((await checkInbox())!.map((m) => m.subject)).toEqual(["Second", "First"]);
    const before = now().getTime();
    expect((await checkClock(new Request("http://localhost/__check/clock?minutes=31"))).status).toBe(200);
    expect(now().getTime() - before).toBeGreaterThanOrEqual(31 * 60_000);
  });
});

describe("the check inbox when another bundle built the app", () => {
  it("still shows the mail, whichever code first made the app (a route's bundle has its own copy of every class)", async () => {
    withEnv({ FACTORY_CHECK: "1" });
    // A route handler is bundled apart from the pages: it has its own copy of every module, yet
    // finds the app the first request made on globalThis. Load a second copy and let it make the app.
    vi.resetModules();
    const other = (await import("@/app-context")) as typeof import("@/app-context");
    const { services } = await other.app();
    await services.email.send({ to: "t@x.dk", subject: "Set up your passkey", text: "link" });
    expect((await checkInbox())?.map((m) => m.subject)).toEqual(["Set up your passkey"]);
  });
});

describe("the check AI route", () => {
  it("outside check mode it answers 404 to GET and to POST, and switches nothing off", async () => {
    const { checkAi } = await import("@/check/ai");
    withEnv(live);
    expect((await checkAi(new Request("http://localhost/__check/ai"))).status).toBe(404);
    expect((await checkAi(new Request("http://localhost/__check/ai", { method: "POST", body: JSON.stringify({ main: "down" }) }))).status).toBe(404);
  });
});
