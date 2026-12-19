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

describe("knowledge check, ordering and label the diagram", () => {
  const typed = (type: string, fields: Record<string, string[]>) => exerciseInput({ title: "T", type, prompt: "P", points: "1", fields });
  const ok = (r: ReturnType<typeof exerciseInput>) => (r as { ok: true; value: never }).value;
  const quick = {
    qText: ["Mitochondria make ATP.", "Which organelle makes ATP?", "", "", ""],
    qFormat: ["true-false", "choice", "", "", ""],
    q0tf: ["0"],
    q1choice: ["Mitochondrion", "Nucleus", "Ribosome", ""],
    q1correct: ["0"],
  };

  it("a Knowledge check needs a question with a marked right answer; an Ordering two steps; a diagram a Visualization and a marked spot", () => {
    expect(typed("quick-check", quick)).toMatchObject({ ok: true });
    expect(typed("quick-check", { ...quick, q0tf: [] , qText: ["Q", "", "", "", ""], qFormat: ["true-false", "", "", "", ""] })).toEqual({ ok: false, error: "errQuestionIncomplete" });
    expect(typed("quick-check", { qText: ["", "", "", "", ""] })).toEqual({ ok: false, error: "errNeedQuestions" });
    expect(typed("ordering", { step: ["One", "Two", ""] })).toMatchObject({ ok: true });
    expect(typed("ordering", { step: ["One"] })).toEqual({ ok: false, error: "errNeedSteps" });
    const viz = "00000000-0000-4000-8000-000000000001";
    expect(typed("label-diagram", { vizId: [viz], labelText: ["Nucleus"], labelX: ["0.5"], labelY: ["0.5"] })).toMatchObject({ ok: true });
    expect(typed("label-diagram", { vizId: [viz], labelText: ["Nucleus"], labelX: [""], labelY: [""] })).toEqual({ ok: false, error: "errNeedLabels" });
    expect(typed("label-diagram", { vizId: [""], labelText: ["Nucleus"], labelX: ["0.5"], labelY: ["0.5"] })).toEqual({ ok: false, error: "errNeedLabels" });
  });

  it("each part is scored on its own, and the data a Student gets holds no answers, order or positions", async () => {
    const { m, x } = await setup();
    const q = (await x.create({ moduleId: m.id }, ok(typed("quick-check", quick))))!;
    const o = (await x.create({ moduleId: m.id }, ok(typed("ordering", { step: ["Alpha", "Bravo", "Charlie", "Delta"] }))))!;
    const l = (await x.create({ moduleId: m.id }, ok(typed("label-diagram", { vizId: ["00000000-0000-4000-8000-000000000001"], labelText: ["Nucleus", "Wall"], labelX: ["0.2", "0.8"], labelY: ["0.3", "0.7"] }))))!;
    for (const e of [q, o, l]) await x.publish(e.id);
    // a Student's view: no marks, no order (the steps are shuffled), no positions
    const seenQ = JSON.stringify(await x.forStudent(q.id));
    expect(seenQ).not.toMatch(/correct|"tf"/i);
    const seenO = (await x.forStudent(o.id))!.exercise.steps!;
    expect([...seenO].sort()).toEqual(["Alpha", "Bravo", "Charlie", "Delta"]);
    expect(seenO).not.toEqual(["Alpha", "Bravo", "Charlie", "Delta"]);
    const seenL = JSON.stringify(await x.forStudent(l.id));
    expect(seenL).not.toMatch(/0\.2|0\.8|0\.3|0\.7/);
    // Knowledge check: one of two parts right
    const rq = (await x.submit(STUDENT, q.id, { fields: { q0: "0", q1: "1" } })) as { score: number; parts: { correct: boolean }[] };
    expect(rq.score).toBe(50);
    expect(rq.parts.map((p) => p.correct)).toEqual([true, false]);
    expect(await x.submit(STUDENT, q.id, { fields: {} })).toBe("no-answer");
    // Ordering: put each shuffled step in its true place, then swap two
    const place = (steps: string[], swap = false) => {
      const truth = ["Alpha", "Bravo", "Charlie", "Delta"];
      const f: Record<string, string> = {};
      steps.forEach((s, j) => (f[`pos${j}`] = String(truth.indexOf(s) + 1)));
      if (swap) [f.pos0, f.pos1] = [f.pos1, f.pos0];
      return f;
    };
    expect((await x.submit(STUDENT, o.id, { fields: place(seenO) })) as { score: number }).toMatchObject({ score: 100 });
    expect((await x.submit(STUDENT, o.id, { fields: place(seenO, true) })) as { score: number }).toMatchObject({ score: 50 });
    // Label the diagram: near the spot counts, far does not
    expect(await x.submit(STUDENT, l.id, { fields: { x0: "0.21", y0: "0.31", x1: "0.1", y1: "0.1" } })).toMatchObject({ score: 50 });
    expect(await x.submit(STUDENT, l.id, { fields: { x0: "0.2", y0: "0.3", x1: "0.8", y1: "0.7" } })).toMatchObject({ score: 100 });
    expect((await x.latest(STUDENT, l.id))!.score).toBe(100);
  });
});

describe("Preview", () => {
  const typed = (type: string, fields: Record<string, string[]>) => exerciseInput({ title: "T", type, prompt: "P", points: "1", fields });
  const ok = (r: ReturnType<typeof exerciseInput>) => (r as { ok: true; value: never }).value;

  it("scores every built type of a Draft Exercise as a Student's Attempt would be scored, and saves no Attempt", async () => {
    const { db, m, x } = await setup();
    const q = (await x.create({ moduleId: m.id }, ok(typed("quick-check", { qText: ["Mitochondria make ATP.", "", "", "", ""], qFormat: ["true-false", "", "", "", ""], q0tf: ["0"] }))))!;
    const o = (await x.create({ moduleId: m.id }, ok(typed("ordering", { step: ["Alpha", "Bravo"] }))))!;
    const l = (await x.create({ moduleId: m.id }, ok(typed("label-diagram", { vizId: ["00000000-0000-4000-8000-000000000001"], labelText: ["Nucleus"], labelX: ["0.2"], labelY: ["0.3"] }))))!;
    const c = (await x.create({ moduleId: m.id }, (mc("Choice") as { ok: true; value: never }).value))!;
    expect((await x.preview(q.id, { fields: { q0: "0" } }))?.result).toMatchObject({ score: 100 });
    expect((await x.preview(q.id, { fields: { q0: "1" } }))?.result).toMatchObject({ score: 0 });
    const steps = (await x.preview(o.id))!.view.exercise.steps!;
    const f: Record<string, string> = {};
    steps.forEach((s, j) => (f[`pos${j}`] = String(["Alpha", "Bravo"].indexOf(s) + 1)));
    expect((await x.preview(o.id, { fields: f }))?.result).toMatchObject({ score: 100 });
    expect((await x.preview(l.id, { fields: { x0: "0.2", y0: "0.3" } }))?.result).toMatchObject({ score: 100 });
    expect((await x.preview(c.id, { choice: "1" }))?.result).toMatchObject({ score: 0 });
    expect((await x.preview(q.id, { fields: {} }))?.result).toBe("no-answer");
    expect(await db.query("SELECT id FROM attempts")).toHaveLength(0);
  });
});
