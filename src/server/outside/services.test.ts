import { describe, expect, it } from "vitest";
import { memorySink, serverLog } from "../log";
import { outsideServices } from "./services";

const prompt = (text: string) => ({ system: "Help.", messages: [{ role: "user" as const, content: text }] });

describe("choosing the outside services in one place", () => {
  it("uses stand-ins in check mode, reading no setting", async () => {
    const logs = memorySink();
    const outside = outsideServices({ FACTORY_CHECK: "1" }, { log: serverLog(logs.sink) });

    expect(await outside.ai.ask({ use: "assistant", freeText: "What is a cell?", prompt })).toMatchObject({ status: "answered" });
    expect(await outside.ai.ask({ use: "assistant", freeText: "Mail me at ida@skole.dk", prompt })).toEqual({
      status: "blocked",
      category: "personal",
    });
    await outside.email.send({ to: "student@example.org", subject: "Your invite", text: "Join the Class" });

    const stored = await outside.storage.put("visualizations/heart.glb", new Uint8Array([1, 2, 3]), "model/gltf-binary");
    expect(await outside.storage.link(stored.pathname)).toContain(stored.pathname);
    await outside.storage.remove(stored.pathname);
  });

  it("outside check mode, refuses to start and names every missing setting", () => {
    expect(() => outsideServices({ TEACHER_EMAIL: "t@skole.dk" }, { log: serverLog(() => {}) })).toThrow(
      /BLOB_READ_WRITE_TOKEN.*RESEND_API_KEY.*records/s,
    );
  });

  it("outside check mode, never falls back to a stand-in", () => {
    expect(() => outsideServices({}, { log: serverLog(() => {}) })).toThrow(
      /TEACHER_EMAIL.*BLOB_READ_WRITE_TOKEN.*RESEND_API_KEY/s,
    );
  });
});
