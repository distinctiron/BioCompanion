import { describe, expect, it } from "vitest";
import { openCheckDatabase } from "@/db/database";
import { migrate } from "@/db/migrate";
import { catalog } from "@/catalog";
import { lessons } from "@/lessons";
import { exercises, exerciseInput } from "@/exercises";
import { studentProgress } from "@/progress";

const STUDENT = "00000000-0000-4000-8000-0000000000aa";
const mc = (title: string, extra = {}) =>
  exerciseInput({ title, type: "multiple-choice", prompt: "Which makes ATP?", options: ["Mitochondrion", "Nucleus", "Ribosome"], correct: "0", points: "1", ...extra });

async function setup() {
  const db = await openCheckDatabase({ seed: false });
  await migrate(db);
  const c = catalog(db);
  const s = await c.createSubject({ title: "Cells", level: "" });
  await c.publish(s.id);
  const m = await c.addModule(s.id, { name: "Energy", summary: "" });
  return { db, c, s, m, l: lessons(db), x: exercises(db) };
}

describe("exercise input", () => {
  it("needs a title, a prompt, two options and exactly one marked right option", () => {
    expect(mc("Q")).toMatchObject({ ok: true });
    expect(mc("")).toMatchObject({ ok: false });
    expect(mc("Q", { correct: undefined })).toMatchObject({ ok: false });
    expect(mc("Q", { correct: "2", options: ["A", "B", ""] })).toMatchObject({ ok: false });
    expect(mc("Q", { options: ["A"], correct: "0" })).toMatchObject({ ok: false });
    expect(mc("Q", { type: "ordering" })).toMatchObject({ ok: false });
  });
});

describe("exercises", () => {
  it("a chosen Lesson decides the Module: the two cannot disagree", async () => {
    const { c, s, m, l, x } = await setup();
    const other = await c.addModule(s.id, { name: "Other", summary: "" });
    const lesson = (await l.add(m.id, { title: "ATP", body: "" }))!;
    const input = (mc("Q") as { ok: true; value: never }).value;
    const e = (await x.create({ moduleId: other.id, lessonId: lesson.id }, input))!;
    expect(e.module_id).toBe(m.id);
    expect(e.lesson_id).toBe(lesson.id);
  });
  it("saying why an Exercise is not accepted uses a label name, not a sentence", () => {
    expect(mc("")).toEqual({ ok: false, error: "errNeedTitle" });
    expect(mc("Q", { correct: undefined })).toEqual({ ok: false, error: "errNeedOneRight" });
  });
  it("Students see Published Module Exercises only, never marked-correct options; Lesson Exercises come with the Lesson", async () => {
    const { s, m, l, x } = await setup();
    const input = (mc("Energy check") as { ok: true; value: never }).value;
    const e = (await x.create({ moduleId: m.id }, input))!;
    expect(await x.forStudent(e.id)).toBeUndefined();
    await x.publish(e.id);
    const seen = (await x.forStudent(e.id))!;
    expect(JSON.stringify(seen)).not.toMatch(/correct/i);
    expect(seen.exercise.options).toEqual(["Mitochondrion", "Nucleus", "Ribosome"]);
    const lesson = (await l.add(m.id, { title: "ATP", body: "" }))!;
    const le = (await x.create({ moduleId: m.id, lessonId: lesson.id }, input))!;
    expect(le.lesson_id).toBe(lesson.id);
    await x.publish(le.id); // a Lesson Exercise is published by its Lesson, not on its own
    expect(await x.forStudent(le.id)).toBeUndefined();
    await l.publish(lesson.id);
    expect(await x.forStudent(le.id)).toBeDefined();
    expect((await x.history(s.id)).map((h) => h.action)).toEqual(["exercise-publish", "exercise-publish"]);
    await x.unpublish(e.id);
    await x.remove(le.id);
    expect((await x.history(s.id)).map((h) => h.action)).toEqual(["exercise-publish", "exercise-publish", "exercise-unpublish", "exercise-delete"]);
    expect(await x.forStudent(le.id)).toBeUndefined();
  });

  it("scores on the server from the chosen option; the latest Attempt counts", async () => {
    const { m, x } = await setup();
    const e = (await x.create({ moduleId: m.id }, (mc("Q") as never as { value: never }).value))!;
    await x.publish(e.id);
    expect(await x.submit(STUDENT, e.id, { choice: undefined })).toBe("no-answer");
    const wrong = await x.submit(STUDENT, e.id, { choice: "1", score: "100" } as never);
    expect(wrong).toMatchObject({ score: 0, parts: [{ correct: false }] });
    expect(JSON.stringify(wrong)).not.toMatch(/Mitochondrion/);
    expect((await x.latest(STUDENT, e.id))?.score).toBe(0);
    await x.submit(STUDENT, e.id, { choice: "0", reasoning: "It has cristae" });
    const last = (await x.latest(STUDENT, e.id))!;
    expect(last).toMatchObject({ score: 100, reasoning: "It has cristae" });
    expect(await x.submit(STUDENT, e.id, { choice: "7" })).toBe("no-answer");
  });
});

describe("editing a Published Exercise", () => {
  const changed = { prompt: "Which holds the DNA?", options: ["Mitochondrion", "Nucleus", "Ribosome"], correct: "1" };
  it("a save is a draft: Students keep the published copy, and are scored against its Answer key, until it is published again", async () => {
    const { s, m, x } = await setup();
    const e = (await x.create({ moduleId: m.id }, (mc("Q") as never as { value: never }).value))!;
    expect(e.changed).toBe(false);
    await x.publish(e.id);
    const saved = (await x.update(e.id, (mc("Q2", changed) as never as { value: never }).value))!;
    expect(saved).toMatchObject({ title: "Q2", prompt: "Which holds the DNA?", status: "published", changed: true });
    expect((await x.forStudent(e.id))!.exercise).toMatchObject({ title: "Q", prompt: "Which makes ATP?" });
    expect((await x.visible()).map((v) => v.title)).toEqual(["Q"]);
    expect(await x.submit(STUDENT, e.id, { choice: "0" })).toMatchObject({ score: 100, parts: [{ label: "Which makes ATP?", correct: true }] });
    const again = (await x.publish(e.id))!;
    expect(again).toMatchObject({ status: "published", changed: false });
    expect((await x.forStudent(e.id))!.exercise).toMatchObject({ title: "Q2", prompt: "Which holds the DNA?" });
    expect(await x.submit(STUDENT, e.id, { choice: "0" })).toMatchObject({ score: 0 });
    expect(await x.submit(STUDENT, e.id, { choice: "1" })).toMatchObject({ score: 100 });
    // each publish that changes what Students see is audited; one that changes nothing is not
    await x.publish(e.id);
    expect((await x.history(s.id)).map((h) => h.action)).toEqual(["exercise-publish", "exercise-publish"]);
  });
  it("a Lesson Exercise's saved changes reach Students when its Lesson is published again", async () => {
    const { s, m, l, x } = await setup();
    const lesson = (await l.add(m.id, { title: "ATP", body: "" }))!;
    const e = (await x.create({ lessonId: lesson.id }, (mc("Q") as never as { value: never }).value))!;
    await l.publish(lesson.id);
    await x.update(e.id, (mc("Q2", changed) as never as { value: never }).value);
    expect((await x.byModule(s.id)).get(m.id)).toMatchObject([{ title: "Q2", status: "published", changed: true }]);
    expect((await x.forStudent(e.id))!.exercise.title).toBe("Q");
    await l.publish(lesson.id);
    expect((await x.forStudent(e.id))!.exercise.title).toBe("Q2");
    expect((await x.get(e.id))!.changed).toBe(false);
    await l.publish(lesson.id); // nothing new: not audited again
    expect((await x.history(s.id)).map((h) => h.action)).toEqual(["exercise-publish", "exercise-publish"]);
  });
});

describe("Done", () => {
  it("Exercise Done on submit; Lesson when all its Exercises are; Module when all Lessons and its own Exercises are; a new item undoes it", async () => {
    const { db, s, m, l, x } = await setup();
    const input = (mc("Q") as never as { value: never }).value;
    const lesson = (await l.add(m.id, { title: "ATP", body: "" }))!;
    const own = (await x.create({ moduleId: m.id }, input))!;
    await x.publish(own.id);
    const inLesson = (await x.create({ moduleId: m.id, lessonId: lesson.id }, input))!;
    await l.publish(lesson.id);
    const mod = async () => (await studentProgress(db, STUDENT)).find((p) => p.subject.id === s.id)!.modules[0];
    expect(await mod()).toMatchObject({ done: false, lessons: [{ done: false }], exercises: [{ done: false, score: null }] });
    await x.submit(STUDENT, inLesson.id, { choice: "1" });
    expect(await mod()).toMatchObject({ done: false, lessons: [{ done: true }] });
    await x.submit(STUDENT, own.id, { choice: "0" });
    expect(await mod()).toMatchObject({ done: true, exercises: [{ done: true, score: 100 }] });
    const more = (await x.create({ moduleId: m.id }, input))!;
    await x.publish(more.id);
    expect(await mod()).toMatchObject({ done: false });
    expect((await studentProgress(db, "00000000-0000-4000-8000-0000000000bb"))[0].modules[0].done).toBe(false);
  });

  it("a Lesson is started (In progress) once opened or once one of its Exercises is Done, until it is Done", async () => {
    const { db, s, m, l, x } = await setup();
    const input = (mc("Q") as never as { value: never }).value;
    const opened = (await l.add(m.id, { title: "Opened", body: "" }))!;
    const worked = (await l.add(m.id, { title: "Worked", body: "" }))!;
    const untouched = (await l.add(m.id, { title: "Untouched", body: "" }))!;
    for (const lesson of [opened, worked, untouched]) await x.create({ moduleId: m.id, lessonId: lesson.id }, input);
    const second = (await x.create({ moduleId: m.id, lessonId: worked.id }, input))!;
    for (const lesson of [opened, worked, untouched]) await l.publish(lesson.id);
    const first = (await x.visible()).find((e) => e.lesson_id === worked.id && e.id !== second.id)!;
    await l.openForStudent(STUDENT, s.id, opened.id);
    await x.submit(STUDENT, first.id, { choice: "0" });
    const ls = async () => (await studentProgress(db, STUDENT)).find((p) => p.subject.id === s.id)!.modules[0].lessons;
    expect(await ls()).toMatchObject([
      { title: "Opened", started: true, done: false },
      { title: "Worked", started: true, done: false },
      { title: "Untouched", started: false, done: false },
    ]);
    await x.submit(STUDENT, second.id, { choice: "0" });
    expect((await ls())[1]).toMatchObject({ started: true, done: true });
  });

  it("a Module is started (In progress) once one of its Lessons is opened, even with nothing Done", async () => {
    const { db, s, m, l, x } = await setup();
    const input = (mc("Q") as never as { value: never }).value;
    const lesson = (await l.add(m.id, { title: "Opened", body: "" }))!;
    await x.create({ moduleId: m.id, lessonId: lesson.id }, input);
    await l.publish(lesson.id);
    const mod = async () => (await studentProgress(db, STUDENT)).find((p) => p.subject.id === s.id)!.modules[0];
    expect(await mod()).toMatchObject({ started: false, done: false });
    await l.openForStudent(STUDENT, s.id, lesson.id);
    expect(await mod()).toMatchObject({ started: true, done: false, lessons: [{ started: true, done: false }] });
  });
});

describe("visualization-based Exercises", () => {
  const AREA = { areaX: "0.2", areaY: "0.2", areaW: "0.3", areaH: "0.3" };
  const VIZ = "00000000-0000-4000-8000-000000001000";
  const questions = [
    { text: "Water leaves the cell.", format: "true-false", truth: "true" },
    { text: "Which organelle makes ATP?", format: "choice", options: ["Nucleus", "Mitochondrion", ""], correct: "1" },
  ];
  const viz = (extra = {}) =>
    exerciseInput({ title: "Point it out", type: "visualization", prompt: "Click where water leaves.", visualization: VIZ, visualizationKind: "image", ...AREA, questions, ...extra });

  it("an image needs its Visualization and a marked area; a video needs a question and has no area", () => {
    expect(viz()).toMatchObject({ ok: true });
    expect(viz({ visualization: "" })).toEqual({ ok: false, error: "errNeedVisualization" });
    expect(viz({ areaW: "" })).toEqual({ ok: false, error: "errNeedArea" });
    expect(viz({ areaX: "0.9", areaW: "0.3" })).toEqual({ ok: false, error: "errNeedArea" });
    expect(viz({ visualizationKind: "video", questions: [] })).toEqual({ ok: false, error: "errNeedQuestion" });
    expect(viz({ visualizationKind: "video", areaW: "" })).toMatchObject({ ok: true });
    expect(viz({ questions: [{ text: "Only text", format: "choice", options: ["A", "B"] }] })).toEqual({ ok: false, error: "errQuestionIncomplete" });
    expect(viz({ questions: [{ text: "", format: "true-false" }] })).toMatchObject({ ok: true }); // an empty slot is ignored
  });

  async function published(kind = "image") {
    const { db, m, x } = await setup();
    await db.query("INSERT INTO visualizations (id, title, kind, content_type, storage_key, size) VALUES ($1, 'Picture', $2, 'x/y', 'k', 1)", [VIZ, kind]);
    const input = viz({ visualizationKind: kind });
    if (!input.ok) throw new Error(input.error);
    const e = (await x.create({ moduleId: m.id }, input.value))!;
    await x.publish(e.id);
    return { x, e };
  }

  it("gives a Student no right area and no right answers", async () => {
    const { x, e } = await published();
    const seen = (await x.forStudent(e.id))!;
    expect(seen.exercise.questions).toEqual([
      { text: "Water leaves the cell.", format: "true-false", options: [] },
      { text: "Which organelle makes ATP?", format: "choice", options: ["Nucleus", "Mitochondrion"] },
    ]);
    expect(seen.exercise.visualization).toEqual({ id: VIZ, kind: "image", clickable: true });
    expect(JSON.stringify(seen)).not.toMatch(/correct|area|truth|0\.2/i);
  });

  it("scores a click inside the area as one part and each question as one more", async () => {
    const { x, e } = await published();
    const all = await x.submit(STUDENT, e.id, { click: { x: 0.3, y: 0.3 }, answers: ["true", "1"] });
    expect(all).toMatchObject({ score: 100, parts: [{ correct: true }, { correct: true }, { correct: true }] });
    const missed = await x.submit(STUDENT, e.id, { click: { x: 0.9, y: 0.3 }, answers: ["false", "1"] });
    expect(missed).toMatchObject({ score: 33, parts: [{ correct: false }, { correct: false }, { correct: true }] });
    expect(await x.submit(STUDENT, e.id, { answers: ["true", "1"] })).toBe("no-answer");
    expect(await x.submit(STUDENT, e.id, { click: { x: 0.3, y: 0.3 }, answers: ["true"] })).toBe("no-answer");
    expect((await x.latest(STUDENT, e.id))?.score).toBe(33);
  });

  it("a video is scored by its questions only", async () => {
    const { x, e } = await published("video");
    expect((await x.forStudent(e.id))!.exercise.visualization).toMatchObject({ kind: "video", clickable: false });
    expect(await x.submit(STUDENT, e.id, { answers: ["true", "0"] })).toMatchObject({ score: 50, parts: [{ correct: true }, { correct: false }] });
  });
});
