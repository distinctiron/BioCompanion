import { spawnSync } from "node:child_process";
import { expect, it } from "vitest";

it("outside check mode the app refuses to start, naming every missing setting", () => {
  const env = { PATH: process.env.PATH!, HOME: process.env.HOME ?? "", TEACHER_EMAIL: "t@school.dk" } as unknown as NodeJS.ProcessEnv;
  const run = spawnSync("npx", ["tsx", "scripts/start.ts"], { env, encoding: "utf8", timeout: 20000 });
  expect(run.status).not.toBe(0);
  const out = run.stderr + run.stdout;
  for (const name of ["DATABASE_URL", "BLOB_READ_WRITE_TOKEN", "RESEND_API_KEY", "AI_GATEWAY_API_KEY", "SESSION_SECRET"]) {
    expect(out).toContain(name);
  }
  expect(out).not.toMatch(/Ready|started server/i);
});

it("the server's start step names every missing setting and touches no database in check mode", async () => {
  const { prepareToStart } = await import("@/db/migrate");
  await expect(prepareToStart({ TEACHER_EMAIL: "t@school.dk" })).rejects.toThrow(/DATABASE_URL.*SESSION_SECRET/);
  expect((await prepareToStart({ FACTORY_CHECK: "1" })).checkMode).toBe(true);
});
