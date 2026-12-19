import { afterEach, describe, expect, it } from "vitest";
import { checkNoClass } from "@/check/no-class";
import { app, resetApp } from "@/app-context";
import { classes } from "@/class";

function withEnv(env: Record<string, string | undefined>) {
  for (const k of ["FACTORY_CHECK", "FACTORY_PASS_KEY", "DATABASE_URL", "BLOB_READ_WRITE_TOKEN", "RESEND_API_KEY", "AI_GATEWAY_API_KEY", "SESSION_SECRET", "TEACHER_EMAIL"]) delete process.env[k];
  Object.assign(process.env, env);
  resetApp();
}
const live = { DATABASE_URL: "postgres://x@localhost:1/none", BLOB_READ_WRITE_TOKEN: "b", RESEND_API_KEY: "r", AI_GATEWAY_API_KEY: "a", SESSION_SECRET: "s".repeat(32), TEACHER_EMAIL: "t@school.dk" };

afterEach(() => withEnv({}));

describe("check: start with no Class", () => {
  it("outside check mode it does not exist", async () => {
    withEnv(live);
    const res = await checkNoClass(new Request("http://localhost/__check/no-class?next=/teacher/class"));
    expect(res.status).toBe(404);
  });

  it("in check mode removes the seeded Class and goes to next", async () => {
    withEnv({ FACTORY_CHECK: "1" });
    expect(await classes((await app()).db).get()).toBeDefined();
    const res = await checkNoClass(new Request("http://localhost/__check/no-class?next=/teacher/class"));
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/teacher/class");
    expect(await classes((await app()).db).get()).toBeUndefined();
  });

  it("never sends anyone off the app", async () => {
    withEnv({ FACTORY_CHECK: "1" });
    const res = await checkNoClass(new Request("http://localhost/__check/no-class?next=//evil.example/x"));
    expect(res.headers.get("location")).toBe("/teacher/class");
  });
});
