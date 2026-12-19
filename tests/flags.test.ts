import { describe, expect, it } from "vitest";
import { openCheckDatabase } from "@/db/database";
import { migrate } from "@/db/migrate";
import { catalog } from "@/catalog";
import { exercises, exerciseInput } from "@/exercises";
import { flags } from "@/flags";
import { shortAnswerMarker } from "@/marking";
import { standInOutside } from "@/server/outside/stand-ins";

const STUDENT = "00000000-0000-4000-8000-0000000000aa";

async function setup() {
  const db = await openCheckDatabase({ seed: false });
  await migrate(db);
  const c = catalog(db);
  const s = await c.createSubject({ title: "Cells", level: "" });
  await c.publish(s.id);
  const m = await c.addModule(s.id, { name: "Energy", summary: "" });
  const x = exercises(db, shortAnswerMarker(standInOutside().outside.ai));
  const input = exerciseInput({ title: "Why ATP", type: "short-answer", prompt: "What does the mitochondrion do?", modelAnswer: "It makes ATP", points: "1" });
  if (!input.ok) throw new Error(input.error);
  const e = (await x.create({ moduleId: m.id }, input.value))!;
  await x.publish(e.id);
  return { db, x, e, f: flags(db) };
}

describe("flags", () => {
  it("flags the latest AI mark once, with a note, waiting for review", async () => {
    const { x, e, f } = await setup();
    await x.submit(STUDENT, e.id, { answer: "Nothing at all" });
    expect(await f.flag(STUDENT, e.id, "I meant ATP")).toBe("flagged");
    expect(await f.flag(STUDENT, e.id, "")).toBe("already-flagged");
    expect((await f.forExercise(STUDENT, e.id))?.status).toBe("waiting");
    expect((await f.forStudent(STUDENT)).map((r) => [r.title, r.status])).toEqual([["Why ATP", "waiting"]]);
  });
  it("refuses a right answer that matched the Model answer exactly, and an Exercise never attempted", async () => {
    const { x, e, f } = await setup();
    expect(await f.flag(STUDENT, e.id, "")).toBe("not-flaggable");
    await x.submit(STUDENT, e.id, { answer: " it MAKES atp" });
    expect(await f.flag(STUDENT, e.id, "")).toBe("not-flaggable");
  });
  it("gives each Flag its own id, even two on one Exercise with the same status", async () => {
    const { db, x, e, f } = await setup();
    await x.submit(STUDENT, e.id, { answer: "Nothing at all" });
    await f.flag(STUDENT, e.id, "");
    await db.query("UPDATE flags SET status = 'kept'");
    await x.submit(STUDENT, e.id, { answer: "Still nothing" });
    await f.flag(STUDENT, e.id, "");
    await db.query("UPDATE flags SET status = 'kept'");
    const rows = await f.forStudent(STUDENT);
    expect(rows).toHaveLength(2);
    expect(new Set(rows.map((r) => r.id)).size).toBe(2);
  });
  it("a retry withdraws the open Flag of the earlier Attempt", async () => {
    const { x, e, f } = await setup();
    await x.submit(STUDENT, e.id, { answer: "Nothing at all" });
    await f.flag(STUDENT, e.id, "");
    await x.submit(STUDENT, e.id, { answer: "Still nothing" });
    expect(await f.forStudent(STUDENT)).toEqual([]);
    expect(await f.flag(STUDENT, e.id, "")).toBe("flagged");
  });
  it("lists waiting Flags without who wrote them, counts them, and decides each once", async () => {
    const { db, x, e, f } = await setup();
    expect(await f.waitingCount()).toBe(0);
    await x.submit(STUDENT, e.id, { answer: "Nothing at all" });
    await f.flag(STUDENT, e.id, "I meant ATP");
    expect(await f.waitingCount()).toBe(1);
    const [w] = await f.waiting();
    expect(JSON.stringify(w)).not.toContain(STUDENT);
    expect(w).toMatchObject({ title: "Why ATP", modelAnswer: "It makes ATP", answer: "Nothing at all", mark: 0, points: 1, note: "I meant ATP" });
    expect(await f.decide(w.id, { mark: 100, comment: "You were right" })).toBe("decided");
    expect(await f.decide(w.id, { mark: undefined, comment: "" })).toBe("already-decided");
    expect(await f.waitingCount()).toBe(0);
    expect(await f.forExercise(STUDENT, e.id)).toMatchObject({ status: "changed", comment: "You were right" });
    expect((await x.latest(STUDENT, e.id))?.score).toBe(100);
    expect((await x.latestScores(STUDENT)).get(e.id)?.score).toBe(100);
    expect(await db.query("SELECT 1 FROM flags WHERE status = 'waiting'")).toEqual([]);
  });
  it("keeping the mark leaves the Score; a mark outside 0, 50, 100 is refused", async () => {
    const { x, e, f } = await setup();
    await x.submit(STUDENT, e.id, { answer: "Nothing at all" });
    await f.flag(STUDENT, e.id, "");
    const [w] = await f.waiting();
    expect(await f.decide(w.id, { mark: 70, comment: "" })).toBe("invalid");
    expect(await f.decide(w.id, { mark: undefined, comment: "Fair mark" })).toBe("decided");
    expect(await f.forExercise(STUDENT, e.id)).toMatchObject({ status: "kept", comment: "Fair mark" });
    expect((await x.latest(STUDENT, e.id))?.score).toBe(0);
  });
});
