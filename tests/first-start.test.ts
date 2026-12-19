import { afterEach, describe, expect, it } from "vitest";
import { register } from "../instrumentation";
import { checkInbox } from "@/check/mail-and-clock";
import { resetApp } from "@/app-context";

/** "On first start, the app emails the Teacher's address a link to register the first passkey." */
function env(e: Record<string, string>) {
  delete process.env.APP_URL;
  Object.assign(process.env, { FACTORY_CHECK: "1", NEXT_RUNTIME: "nodejs" }, e);
  resetApp();
}
afterEach(() => {
  for (const k of ["APP_URL", "FACTORY_CHECK", "NEXT_RUNTIME"]) delete process.env[k];
  resetApp();
});

describe("when the server starts", () => {
  it("with APP_URL set, it emails the Teacher the setup link before anyone opens a page", async () => {
    env({ APP_URL: "https://biology.school.dk" });
    await register();
    const setup = (await checkInbox())!.filter((m) => /set up your passkey/i.test(m.subject));
    expect(setup).toHaveLength(1);
    expect(setup[0].text).toMatch(/https:\/\/biology\.school\.dk\/passkeys\/new\?link=/);
  });

  it("without APP_URL it does not know its own address yet, so it waits for the first visit to Login", async () => {
    env({});
    await register();
    expect(await checkInbox()).toEqual([]);
  });
});
