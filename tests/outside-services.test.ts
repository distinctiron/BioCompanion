import { describe, expect, it, vi } from "vitest";
import { openCheckDatabase, type Database } from "@/db/database";
import { migrate } from "@/db/migrate";
import { memorySink, serverLog } from "@/server/log";
import { outsideServices } from "@/services";
import { readSettings } from "@/settings";

const live = readSettings({ DATABASE_URL: "postgres://x", BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_store_secret", RESEND_API_KEY: "re_key", AI_GATEWAY_API_KEY: "gw_key", SESSION_SECRET: "s", TEACHER_EMAIL: "t@school.dk" });
const check = readSettings({ FACTORY_CHECK: "1" });
const unusedDb = { query: vi.fn() } as unknown as Database;
const prompt = (text: string) => ({ system: "Help.", messages: [{ role: "user" as const, content: text }] });

async function checkDb() {
  const db = await openCheckDatabase({ seed: false });
  await migrate(db);
  return db;
}

describe("outside services, one interface each", () => {
  it("in check mode an email is written to the log and kept for the check inbox, not sent", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const fetch = vi.fn();
    const s = outsideServices(check, { db: unusedDb, fetch });
    await s.email.send({ to: "t@school.dk", subject: "Register your passkey", text: "Open https://x/link" });
    expect(fetch).not.toHaveBeenCalled();
    const logged = log.mock.calls.flat().join(" ");
    for (const part of ["t@school.dk", "Register your passkey", "Open https://x/link"]) expect(logged).toContain(part);
    expect(s.check?.mail()).toEqual([{ to: "t@school.dk", subject: "Register your passkey", text: "Open https://x/link" }]);
    log.mockRestore();
  });

  it("outside check mode an email goes through Resend with its key", async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ id: "1" }), { status: 200 }));
    const s = outsideServices(live, { db: unusedDb, fetch });
    expect(s.check).toBeUndefined();
    await s.email.send({ to: "t@school.dk", subject: "Hi", text: "Body" });
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect(new Headers(init.headers).get("authorization")).toBe("Bearer re_key");
    expect(JSON.parse(init.body as string)).toMatchObject({ to: ["t@school.dk"], subject: "Hi", text: "Body" });
  });

  it("a failed send through Resend is an error, never a silent stand-in", async () => {
    const fetch = vi.fn(async () => new Response("nope", { status: 500 }));
    await expect(outsideServices(live, { db: unusedDb, fetch }).email.send({ to: "a@b.dk", subject: "s", text: "t" })).rejects.toThrow();
  });

  it("in check mode the Guarded AI and the media store answer with stand-ins, and the Guard's counts are kept", async () => {
    const s = outsideServices(check, { db: await checkDb(), log: serverLog(memorySink().sink) });
    expect(await s.ai.ask({ use: "assistant", freeText: "What is a cell?", prompt })).toMatchObject({ status: "answered" });
    expect(await s.ai.ask({ use: "assistant", freeText: "Mail me at ida@skole.dk", prompt })).toEqual({ status: "blocked", category: "personal" });
    expect(await s.guardBlockCounts()).toMatchObject({ personal: 1 });
    const stored = await s.media.put("img/leaf.png", new Uint8Array([1, 2, 3]), "image/png");
    expect(await s.media.read(stored.key)).toEqual(new Uint8Array([1, 2, 3]));
    expect(await s.media.head(stored.key, 2)).toEqual({ size: 3, start: new Uint8Array([1, 2]) });
    expect(await s.media.uploadTarget(stored.key, "image/png", 10)).toEqual({ via: "app" });
    await s.media.remove(stored.key);
    expect(await s.media.read(stored.key)).toBeUndefined();
  });

  it("outside check mode a file goes from the browser straight to private Blob, with a token for that path, type and size only", async () => {
    const { getPayloadFromClientToken } = await import("@vercel/blob/client");
    const target = await outsideServices(live, { db: unusedDb }).media.uploadTarget("visualizations/x.png", "image/png", 200 * 1024 * 1024);
    expect(target.via).toBe("blob");
    const payload = getPayloadFromClientToken((target as { clientToken: string }).clientToken);
    expect(payload).toMatchObject({ pathname: "visualizations/x.png", allowedContentTypes: ["image/png"], maximumSizeInBytes: 200 * 1024 * 1024 });
    expect(payload.validUntil).toBeGreaterThan(Date.now());
  });
});
