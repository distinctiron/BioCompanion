import { describe, expect, it, vi } from "vitest";
import { openCheckDatabase } from "@/db/database";
import { migrate } from "@/db/migrate";
import { people } from "@/people";
import { assistant } from "@/assistant";
import { standInOutside } from "@/server/outside/stand-ins";

const world = vi.hoisted(() => ({ store: undefined as unknown, personId: "" }));
vi.mock("@/app-context", () => ({
  signedInPerson: async () => ({ id: world.personId, role: "Student" }),
  jsonBody: async (req: Request) => req.json(),
  assistantStore: async () => world.store,
}));

describe("POST /api/assistant", () => {
  it("streams the answer as several chunk lines before the outcome line", async () => {
    const db = await openCheckDatabase({ seed: false });
    await migrate(db);
    const ana = await people(db).findOrCreate({ email: "ana@school.example", name: "Ana Jensen", role: "Student" });
    const so = standInOutside();
    so.ai.mainModelAnswers("Osmosis is the diffusion of water across a membrane.");
    world.store = assistant(db, so.outside.ai, so.clock.now);
    world.personId = ana.id;
    const { POST } = await import("../app/api/assistant/route");

    const res = await POST(new Request("http://localhost/api/assistant", { method: "POST", body: JSON.stringify({ text: "What is osmosis?", path: "/catalog" }) }));
    const lines = (await res.text()).trim().split("\n").map((l) => JSON.parse(l) as { type: string; text?: string; answer?: string });

    const chunks = lines.slice(0, -1);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((l) => l.type === "chunk")).toBe(true);
    expect(chunks.map((l) => l.text).join("")).toBe("Osmosis is the diffusion of water across a membrane.");
    expect(lines.at(-1)).toMatchObject({ type: "answered", answer: "Osmosis is the diffusion of water across a membrane." });
  });
});
