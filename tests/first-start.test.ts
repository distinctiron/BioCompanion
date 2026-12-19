import { afterEach, describe, expect, it, vi } from "vitest";
import { register } from "../instrumentation";
import { checkInbox } from "@/check/mail-and-clock";
import { app, firstStart, resetApp } from "@/app-context";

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

describe("when the setup email cannot be sent", () => {
  it("logs one structured line naming only where and the error's kind, never its message or the address, and tries again next time", async () => {
    env({ APP_URL: "https://biology.school.dk" });
    const { services } = await app();
    const send = services.email.send.bind(services.email);
    let fail = true;
    services.email.send = async (m) => {
      if (fail) throw new Error(`Resend refused mail to ${m.to}`);
      return send(m);
    };
    const out = vi.spyOn(console, "log").mockImplementation(() => {});
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    try {
      await register();
      const said = [...out.mock.calls, ...err.mock.calls].map((c) => c.join(" "));
      expect(err).not.toHaveBeenCalled();
      expect(said.map((l) => JSON.parse(l))).toEqual([{ event: "error", where: "first-start", kind: "Error" }]);
      expect(said.join("\n")).not.toMatch(/Resend refused|@/);
    } finally {
      out.mockRestore();
      err.mockRestore();
    }
    fail = false;
    await firstStart({ origin: "https://biology.school.dk" });
    expect((await checkInbox())!.filter((m) => /set up your passkey/i.test(m.subject))).toHaveLength(1);
  });
});
