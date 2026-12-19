import { describe, expect, it } from "vitest";
import { openCheckDatabase } from "@/db/database";
import { migrate } from "@/db/migrate";
import { catalog } from "@/catalog";
import { lessons } from "@/lessons";
import { exercises, exerciseInput } from "@/exercises";
import { flags } from "@/flags";
import { shortAnswerMarker } from "@/marking";
import { standInOutside } from "@/server/outside/stand-ins";

const ANN = "00000000-0000-4000-8000-0000000000aa";
const BEN = "00000000-0000-4000-8000-0000000000bb";
const value = (r: ReturnType<typeof exerciseInput>) => (r as { ok: true; value: never }).value;
const mc = (correct: string) => value(exerciseInput({ title: "Q", type: "multiple-choice", prompt: "Which makes ATP?", options: ["Mitochondrion", "Nucleus", "Ribosome"], correct, points: "1" }));
const sa = (modelAnswer: string) => value(exerciseInput({ title: "Why ATP", type: "short-answer", prompt: "What does the mitochondrion do?", modelAnswer, points: "2" }));

async function setup() {
  const db = await openCheckDatabase({ seed: false });
  await migrate(db);
  const c = catalog(db);
  const s = await c.createSubject({ title: "Cells", level: "" });
  await c.publish(s.id);
  const m = await c.addModule(s.id, { name: "Energy", summary: "" });
  const so = standInOutside();
  const x = exercises(db, shortAnswerMarker(so.outside.ai));
  return { db, m, x, so, l: lessons(db), f: flags(db) };
}
const latest = async (x: ReturnType<typeof exercises>, id: string) => ({ [ANN]: (await x.latest(ANN, id))?.score, [BEN]: (await x.latest(BEN, id))?.score });

describe("re-marking earlier Attempts after a correction", () => {
  it("publishing a corrected Answer key re-marks every Attempt, and the Scores follow", async () => {
    const { x, m } = await setup();
    const e = (await x.create({ moduleId: m.id }, mc("1")))!; // the key is wrong: the Nucleus
    await x.publish(e.id);
    await x.submit(ANN, e.id, { choice: "0" });
    await x.submit(BEN, e.id, { choice: "1" });
    expect(await latest(x, e.id)).toEqual({ [ANN]: 0, [BEN]: 100 });
    await x.update(e.id, mc("0")); // saved but not published: nothing moves
    expect(await latest(x, e.id)).toEqual({ [ANN]: 0, [BEN]: 100 });
    await x.publish(e.id);
    expect(await latest(x, e.id)).toEqual({ [ANN]: 100, [BEN]: 0 });
    expect(await x.latest(ANN, e.id)).toMatchObject({ score: 100, parts: [{ label: "Which makes ATP?", correct: true }] });
    expect((await x.latestScores(BEN)).get(e.id)?.score).toBe(0);
  });

  it("short answers whose Model answer changed go back through the Guard and AI, Awaiting marking until done", async () => {
    const { x, m, so } = await setup();
    const e = (await x.create({ moduleId: m.id }, sa("It stores fat")))!; // a wrong Model answer
    await x.publish(e.id);
    so.ai.mainModelAnswers("wrong");
    await x.submit(ANN, e.id, { answer: "It makes ATP" });
    await x.submit(BEN, e.id, { answer: "It makes energy" });
    so.ai.mainModelIsDown();
    await x.update(e.id, sa("It makes ATP"));
    await x.publish(e.id);
    // the one equal to the new Model answer is right at once, without the AI; the other waits
    expect(await x.latest(ANN, e.id)).toMatchObject({ score: 100, awaiting: false, aiMarked: false });
    expect(await x.latest(BEN, e.id)).toMatchObject({ score: null, awaiting: true });
    so.ai.mainModelIsUp();
    so.ai.mainModelAnswers("right");
    expect(await x.markAwaiting()).toBe(1);
    expect(await x.latest(BEN, e.id)).toMatchObject({ score: 100, awaiting: false, aiMarked: true });
    expect(JSON.stringify(so.ai.promptsToMainModel().at(-1))).toContain("It makes ATP");
  });
  it("is marked by the AI at once when it is up, so nothing shows as waiting", async () => {
    const { x, m, so } = await setup();
    const e = (await x.create({ moduleId: m.id }, sa("It stores fat")))!;
    await x.publish(e.id);
    so.ai.mainModelAnswers("wrong");
    await x.submit(ANN, e.id, { answer: "It makes energy" });
    so.ai.mainModelAnswers("partly");
    await x.update(e.id, sa("It makes ATP"));
    await x.publish(e.id);
    expect(await x.latest(ANN, e.id)).toMatchObject({ score: 50, awaiting: false, aiMarked: true });
  });
  it("a correction that leaves the Model answer alone does not touch short answers", async () => {
    const { x, m, so } = await setup();
    const e = (await x.create({ moduleId: m.id }, sa("It makes ATP")))!;
    await x.publish(e.id);
    so.ai.mainModelAnswers("partly");
    await x.submit(ANN, e.id, { answer: "Energy" });
    await x.update(e.id, value(exerciseInput({ title: "Why ATP?", type: "short-answer", prompt: "What does the mitochondrion do?", modelAnswer: " it  makes ATP ", points: "2" })));
    so.ai.mainModelAnswers("wrong");
    await x.publish(e.id);
    expect(await x.latest(ANN, e.id)).toMatchObject({ score: 50, awaiting: false, aiMarked: true });
  });
  it("marks the Teacher set when deciding a Flag are kept; an open Flag is withdrawn", async () => {
    const { x, m, so, f } = await setup();
    const e = (await x.create({ moduleId: m.id }, sa("It stores fat")))!;
    await x.publish(e.id);
    so.ai.mainModelAnswers("wrong");
    await x.submit(ANN, e.id, { answer: "It makes ATP" });
    await x.submit(BEN, e.id, { answer: "It makes energy" });
    await f.flag(ANN, e.id, "I was right");
    await f.flag(BEN, e.id, "Me too");
    const [first] = await f.waiting();
    expect(await f.decide(first.id, { mark: 100, comment: "Yes" })).toBe("decided");
    so.ai.mainModelAnswers("wrong");
    await x.update(e.id, sa("It makes ATP and more"));
    await x.publish(e.id);
    // the decided one stays at the Teacher's mark and keeps its Flag; the other was re-marked and its open Flag withdrawn
    expect(await x.latest(ANN, e.id)).toMatchObject({ score: 100, awaiting: false });
    expect(await f.forExercise(ANN, e.id)).toMatchObject({ status: "changed", comment: "Yes" });
    expect(await x.latest(BEN, e.id)).toMatchObject({ score: 0, aiMarked: true });
    expect(await f.waitingCount()).toBe(0);
  });
  it("re-marks the Exercises of a Lesson when it is published again", async () => {
    const { x, m, l } = await setup();
    const lesson = (await l.add(m.id, { title: "ATP", body: "" }))!;
    const e = (await x.create({ lessonId: lesson.id }, mc("1")))!;
    await l.publish(lesson.id);
    await x.submit(ANN, e.id, { choice: "0" });
    await x.update(e.id, mc("0"));
    expect((await x.latest(ANN, e.id))?.score).toBe(0);
    await l.publish(lesson.id);
    expect((await x.latest(ANN, e.id))?.score).toBe(100);
  });
  it("re-marks the other types from their stored answers", async () => {
    const { x, m } = await setup();
    const quick = (right: string) => value(exerciseInput({ title: "K", type: "quick-check", prompt: "P", points: "1", fields: { qText: ["Mitochondria make ATP."], qFormat: ["true-false"], q0tf: [right] } }));
    const e = (await x.create({ moduleId: m.id }, quick("1")))!;
    await x.publish(e.id);
    await x.submit(ANN, e.id, { fields: { q0: "0" } });
    expect((await x.latest(ANN, e.id))?.score).toBe(0);
    await x.update(e.id, quick("0"));
    await x.publish(e.id);
    expect(await x.latest(ANN, e.id)).toMatchObject({ score: 100, parts: [{ label: "Mitochondria make ATP.", correct: true }] });
  });
});
