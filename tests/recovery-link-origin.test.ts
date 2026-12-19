import { afterEach, describe, expect, it } from "vitest";
import { recovery } from "@/passkey-routes";
import { checkInbox } from "@/check/mail-and-clock";
import { resetApp, siteOf } from "@/app-context";
import { REQUEST_ORIGIN_HEADER } from "@/request-origin";
import { NextRequest } from "next/server";
import { requestHeaders } from "../proxy";

/**
 * The threat "a stolen recovery link": the link the Teacher is emailed must lead to this app,
 * whatever host a request for it claims to come through.
 */
function env(e: Record<string, string>) {
  delete process.env.APP_URL;
  Object.assign(process.env, { FACTORY_CHECK: "1" }, e);
  resetApp();
}
afterEach(() => {
  delete process.env.APP_URL;
  delete process.env.FACTORY_CHECK;
  resetApp();
});

const forged = { "x-forwarded-host": "evil.example", "x-forwarded-proto": "https", host: "evil.example" };
const askForRecovery = () => recovery(new Request("http://localhost:3000/passkeys/recovery", { method: "POST", headers: forged }));
const emailedLink = async () => (await checkInbox())![0].text.match(/https?:\/\/\S+/)![0];

describe("the recovery link a request makes the app email", () => {
  it("leads to the app's own address, not a forged X-Forwarded-Host or Host", async () => {
    env({});
    expect((await askForRecovery()).status).toBe(200);
    expect(new URL(await emailedLink()).host).toBe("localhost:3000");
  });

  it("a page (Login, on first start) builds it from the address proxy.ts stamps, never one a client sends", async () => {
    env({});
    const fromClient = new NextRequest("http://localhost:3000/login", { headers: { ...forged, [REQUEST_ORIGIN_HEADER]: "https://evil.example" } });
    expect(await siteOf(requestHeaders(fromClient))).toEqual({ origin: "http://localhost:3000" });
  });

  it("leads to APP_URL when it is set", async () => {
    env({ APP_URL: "https://biology.school.dk" });
    expect((await askForRecovery()).status).toBe(200);
    expect(await emailedLink()).toMatch(/^https:\/\/biology\.school\.dk\/passkeys\/new\?link=/);
  });
});
