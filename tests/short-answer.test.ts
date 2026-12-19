import { describe, expect, it } from "vitest";
import { openCheckDatabase } from "@/db/database";
import { migrate } from "@/db/migrate";
import { catalog } from "@/catalog";
import { exercises, exerciseInput } from "@/exercises";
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
  const so = standInOutside();
  const marker = shortAnswerMarker(so.outside.ai);
  const x = exercises(db, marker);
  const input = exerciseInput({ title: "Why ATP", type: "short-answer", prompt: "What does the mitochondrion do?", modelAnswer: "It makes ATP", points: "1" });
  if (!input.ok) throw new Error(input.error);
  const e = (await x.create({ moduleId: m.id }, input.value))!;
  await x.publish(e.id);
  return { db, x, e, so };
}

describe("short answer input", () => {
  it("needs a Model answer", () => {
    expect(exerciseInput({ title: "T", type: "short-answer", prompt: "Q" })).toEqual({ ok: false, error: "errNeedModelAnswer" });
  });
});

describe("short answers", () => {
  it("never gives the Model answer to a Student", async () => {
    const { x, e } = await setup();
    expect(JSON.stringify(await x.forStudent(e.id))).not.toContain("makes ATP");
  });
  it("an answer equal to the Model answer, ignoring capitals and extra spaces, is right without the AI", async () => {
    const { x, e, so } = await setup();
    const r = await x.submit(STUDENT, e.id, { answer: "  it  MAKES   atp " });
    expect(r).toMatchObject({ score: 100, aiMarked: false, awaiting: false });
    expect(so.ai.promptsToMainModel()).toHaveLength(0);
  });
  it("any other answer is marked right, partly right or wrong by the AI and shown as AI-marked", async () => {
    const { x, e, so } = await setup();
    for (const [reply, score] of [["right", 100], ["partly", 50], ["wrong", 0]] as const) {
      so.ai.mainModelAnswers(reply);
      expect(await x.submit(STUDENT, e.id, { answer: "Energy for the cell" })).toMatchObject({ score, aiMarked: true, awaiting: false });
    }
    expect((await x.latest(STUDENT, e.id))?.score).toBe(0);
    expect(JSON.stringify(so.ai.promptsToMainModel()[0])).toContain("It makes ATP");
  });
  it("an answer the Guard blocks is not submitted and nothing is stored", async () => {
    const { x, e, db } = await setup();
    expect(await x.submit(STUDENT, e.id, { answer: "Call me on 12 34 56 78 90" })).toBe("blocked");
    expect(await db.query("SELECT id FROM attempts")).toHaveLength(0);
  });
  it("is Awaiting marking, and Done, when the AI is unavailable; the job marks it later, Guard first", async () => {
    const { x, e, so, db } = await setup();
    so.ai.guardIsDown();
    const r = await x.submit(STUDENT, e.id, { answer: "Energy for the cell" });
    expect(r).toMatchObject({ awaiting: true, score: null });
    expect((await x.latestScores(STUDENT)).get(e.id)).toMatchObject({ score: null, awaiting: true });
    expect(await x.markAwaiting()).toBe(0); // still down
    const up = standInOutside();
    up.ai.mainModelAnswers("partly");
    const later = exercises(db, shortAnswerMarker(up.outside.ai));
    expect(await later.markAwaiting()).toBe(1);
    expect(await later.latest(STUDENT, e.id)).toMatchObject({ score: 50, awaiting: false, aiMarked: true });
  });
  it("a budget used up leaves the Attempt Awaiting marking", async () => {
    const { x, e, so } = await setup();
    so.ai.spendingLimitReached();
    const r = await x.submit(STUDENT, e.id, { answer: "Energy for the cell" });
    expect(r).toMatchObject({ awaiting: true });
  });
});

describe("short answers in Preview", () => {
  it("are marked as a Student's would be, by the Model answer or the AI, and nothing is stored", async () => {
    const { x, e, db, so } = await setup();
    expect((await x.preview(e.id, { answer: "It makes ATP" }))?.result).toMatchObject({ score: 100, aiMarked: false });
    so.ai.mainModelAnswers("partly");
    expect((await x.preview(e.id, { answer: "Energy for the cell" }))?.result).toMatchObject({ score: 50, aiMarked: true, answer: "Energy for the cell" });
    expect((await x.preview(e.id, { answer: "Call me on 12 34 56 78 90" }))?.result).toBe("blocked");
    expect(await db.query("SELECT id FROM attempts")).toHaveLength(0);
  });
});
