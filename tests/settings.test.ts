import { describe, expect, it } from "vitest";
import { readSettings, MissingSettingsError } from "@/settings";

const full = {
  DATABASE_URL: "postgres://u:p@host/db",
  BLOB_READ_WRITE_TOKEN: "blob",
  RESEND_API_KEY: "re_x",
  AI_GATEWAY_API_KEY: "ai",
  SESSION_SECRET: "s".repeat(32),
  TEACHER_EMAIL: "teacher@school.dk",
};

describe("settings", () => {
  it("in check mode reads none of the settings", () => {
    const s = readSettings({ FACTORY_CHECK: "1" });
    expect(s.checkMode).toBe(true);
  });

  it("outside check mode names every missing setting", () => {
    try {
      readSettings({ DATABASE_URL: "x", TEACHER_EMAIL: "t@x.dk" });
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(MissingSettingsError);
      const msg = (e as Error).message;
      for (const name of ["BLOB_READ_WRITE_TOKEN", "RESEND_API_KEY", "AI_GATEWAY_API_KEY", "SESSION_SECRET"]) {
        expect(msg).toContain(name);
      }
      expect(msg).not.toContain("DATABASE_URL");
    }
  });

  it("on Vercel the gateway key is not needed: the deployment's own token is used", () => {
    const { AI_GATEWAY_API_KEY: _drop, ...rest } = full;
    const s = readSettings({ ...rest, VERCEL: "1" });
    expect(s.checkMode).toBe(false);
  });

  it("outside check mode with every setting reads them", () => {
    const s = readSettings({ ...full, APP_URL: "https://bio.example" });
    expect(s).toMatchObject({ checkMode: false, databaseUrl: full.DATABASE_URL, teacherEmail: full.TEACHER_EMAIL, appUrl: "https://bio.example" });
  });
});
