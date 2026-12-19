import { afterEach, describe, expect, it } from "vitest";
import { GET } from "../app/api/jobs/mark-awaiting/route";
import { resetApp } from "@/app-context";
import { readSettings } from "@/settings";

afterEach(() => {
  delete process.env.FACTORY_CHECK;
  resetApp();
});

describe("the scheduled job that marks Awaiting marking short answers", () => {
  it("runs in check mode and says how many it marked", async () => {
    process.env.FACTORY_CHECK = "1";
    resetApp();
    const res = await GET(new Request("http://localhost/api/jobs/mark-awaiting"));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ marked: 0 });
  });

  it("takes its secret from the settings", () => {
    const live = { DATABASE_URL: "postgres://x", BLOB_READ_WRITE_TOKEN: "b", RESEND_API_KEY: "r", AI_GATEWAY_API_KEY: "a", SESSION_SECRET: "s", TEACHER_EMAIL: "t@x.dk" };
    expect(readSettings({ ...live, CRON_SECRET: "c" }).cronSecret).toBe("c");
    expect(readSettings(live).cronSecret).toBeUndefined();
  });
});
