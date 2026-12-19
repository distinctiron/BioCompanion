import { afterEach, describe, expect, it } from "vitest";
import { checkClock } from "@/check/clock";
import { library, resetApp } from "@/app-context";

function withEnv(env: Record<string, string | undefined>) {
  for (const k of ["FACTORY_CHECK", "FACTORY_PASS_KEY", "DATABASE_URL", "BLOB_READ_WRITE_TOKEN", "RESEND_API_KEY", "AI_GATEWAY_API_KEY", "SESSION_SECRET", "TEACHER_EMAIL"]) delete process.env[k];
  Object.assign(process.env, env);
  resetApp();
}
const live = { DATABASE_URL: "postgres://x@localhost:1/none", BLOB_READ_WRITE_TOKEN: "b", RESEND_API_KEY: "r", AI_GATEWAY_API_KEY: "a", SESSION_SECRET: "s".repeat(32), TEACHER_EMAIL: "t@school.dk" };
const clock = (ahead: string) => checkClock(new Request(`http://localhost/__check/clock?ahead=${ahead}`));

afterEach(async () => {
  withEnv({ FACTORY_CHECK: "1" });
  await clock("0");
  withEnv({});
});

describe("check clock", () => {
  it("outside check mode it does not exist", async () => {
    withEnv(live);
    expect((await clock("16")).status).toBe(404);
  });

  it("in check mode it moves the app's clock ahead, so a media link can be seen to run out", async () => {
    withEnv({ FACTORY_CHECK: "1" });
    const md = await library();
    const [viz] = await md.library();
    const link = await md.link(viz.id);
    expect(await md.open(viz.id, link.token)).toBeDefined();
    expect((await clock("14")).status).toBe(200);
    expect(await md.open(viz.id, link.token)).toBeDefined();
    await clock("16");
    expect(await md.open(viz.id, link.token)).toBeUndefined();
    await clock("0");
    expect(await md.open(viz.id, link.token)).toBeDefined();
  });

  it("refuses what is not a number of minutes", async () => {
    withEnv({ FACTORY_CHECK: "1" });
    expect((await clock("soon")).status).toBe(400);
  });
});
