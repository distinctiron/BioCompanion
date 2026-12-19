import { describe, expect, it, vi } from "vitest";
import { outsideServices } from "@/services";
import { readSettings } from "@/settings";

const live = readSettings({ DATABASE_URL: "postgres://x", BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_store_secret", RESEND_API_KEY: "re_key", AI_GATEWAY_API_KEY: "gw_key", SESSION_SECRET: "s", TEACHER_EMAIL: "t@school.dk" });

describe("outside services", () => {
  it("in check mode an email is written to the log, not sent", async () => {
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    const fetch = vi.fn();
    const s = outsideServices(readSettings({ FACTORY_CHECK: "1" }), fetch);
    await s.email.send({ to: "t@school.dk", subject: "Register your passkey", text: "Open https://x/link" });
    expect(fetch).not.toHaveBeenCalled();
    expect(log.mock.calls.flat().join(" ")).toContain("Register your passkey");
    expect(s.email.sent?.()).toEqual([{ to: "t@school.dk", subject: "Register your passkey", text: "Open https://x/link" }]);
    log.mockRestore();
  });

  it("outside check mode an email goes through Resend with its key", async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ id: "1" }), { status: 200 }));
    const s = outsideServices(live, fetch);
    await s.email.send({ to: "t@school.dk", subject: "Hi", text: "Body" });
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer re_key");
    expect(JSON.parse(init.body as string)).toMatchObject({ to: ["t@school.dk"], subject: "Hi", text: "Body" });
  });

  it("a failed send through Resend is an error, never a silent stand-in", async () => {
    const fetch = vi.fn(async () => new Response("nope", { status: 500 }));
    await expect(outsideServices(live, fetch).email.send({ to: "a@b.dk", subject: "s", text: "t" })).rejects.toThrow();
  });

  it("in check mode the AI and the media store answer with stand-ins", async () => {
    const s = outsideServices(readSettings({ FACTORY_CHECK: "1" }), vi.fn());
    expect(typeof (await s.ai.generate({ system: "You help", prompt: "What is a cell?" }))).toBe("string");
    const stored = await s.media.put("img/leaf.png", new Uint8Array([1, 2, 3]), "image/png");
    expect(await s.media.read(stored.key)).toEqual(new Uint8Array([1, 2, 3]));
    await s.media.remove(stored.key);
    expect(await s.media.read(stored.key)).toBeUndefined();
  });

  it("outside check mode the AI goes through the gateway with its key", async () => {
    const fetch = vi.fn(async () => new Response(JSON.stringify({ choices: [{ message: { content: "A cell is…" } }] }), { status: 200 }));
    const text = await outsideServices(live, fetch).ai.generate({ system: "You help", prompt: "What is a cell?" });
    expect(text).toBe("A cell is…");
    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://ai-gateway.vercel.sh/v1/chat/completions");
    expect((init.headers as Record<string, string>).authorization).toBe("Bearer gw_key");
  });
});
