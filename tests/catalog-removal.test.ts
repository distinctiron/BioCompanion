import { describe, expect, it } from "vitest";
import { openCheckDatabase, type Database } from "@/db/database";
import { migrate } from "@/db/migrate";
import { catalog } from "@/catalog";
import { lessons } from "@/lessons";
import { exercises } from "@/exercises";
import { people } from "@/people";
import { studentProgress } from "@/progress";
import { assistant } from "@/assistant";
import { questionTrends } from "@/question-trends";
import { standInOutside } from "@/server/outside/stand-ins";

/** A Published Subject with one Module, one Published Lesson with an Exercise, and a Student who opened and answered it. */
async function setup() {
  const db = await openCheckDatabase({ seed: false });
  await migrate(db);
  const c = catalog(db);
  const subject = await c.createSubject({ title: "Ecology", level: "2.g" });
  await c.publish(subject.id);
  const module = await c.addModule(subject.id, { name: "Food webs", summary: "" });
  const l = lessons(db);
  const lesson = (await l.add(module.id, { title: "Producers", body: "Plants make food." }))!;
  const x = exercises(db);
  const input = await x.input({ title: "Who makes food?", type: "multiple-choice", prompt: "Pick one", points: "1", options: ["Plants", "Foxes"], correct: "0" });
  if (!input.ok) throw new Error(input.error);
  const exercise = (await x.create({ lessonId: lesson.id }, input.value))!;
  await l.publish(lesson.id);
  const ana = (await people(db).findOrCreate({ email: "ana@x.example", name: "Ana A", role: "Student" }))!;
  await l.openForStudent(ana.id, subject.id, lesson.id);
  await x.submit(ana.id, exercise.id, { choice: "0" });
  return { db, c, l, x, subject, module, lesson, exercise, ana };
}

const doneLessons = async (db: Database, personId: string) =>
  (await studentProgress(db, personId)).flatMap((s) => s.modules.flatMap((m) => m.lessons.filter((x) => x.done).map((x) => `${s.subject.title}/${x.title}`)));

describe("unpublishing and deleting a Subject", () => {
  it("unpublishing hides it from Students at once, is audited with the item and time, and progress returns on republish", async () => {
    const { db, c, subject, ana } = await setup();
    expect(await doneLessons(db, ana.id)).toEqual(["Ecology/Producers"]);
    expect((await c.unpublish(subject.id))?.status).toBe("draft");
    expect(await c.published()).toEqual([]);
    expect(await c.publishedSubject(subject.id)).toBeUndefined();
    expect(await doneLessons(db, ana.id)).toEqual([]);
    const last = (await c.auditLog()).at(-1)!;
    expect(last).toMatchObject({ item: "Ecology", subject_id: subject.id, action: "unpublish" });
    expect(new Date(last.at).getTime()).toBeGreaterThan(Date.now() - 60_000);
    await c.publish(subject.id);
    expect(await doneLessons(db, ana.id)).toEqual(["Ecology/Producers"]);
  });

  it("unpublishing a Draft or an unknown Subject writes no audit entry", async () => {
    const { c } = await setup();
    const draft = await c.createSubject({ title: "Draft one", level: "" });
    const before = (await c.auditLog()).length;
    await c.unpublish(draft.id);
    expect(await c.unpublish("not-an-id")).toBeUndefined();
    expect((await c.auditLog()).length).toBe(before);
  });

  it("deleting removes its Lessons, Exercises and Students' progress, keeps Conversations in My questions, takes its Questions out of trends, and is audited", async () => {
    const { db, c, l, x, subject, lesson, exercise, ana } = await setup();
    const { outside } = standInOutside();
    const a = assistant(db, outside.ai, () => new Date());
    await a.ask(ana.id, { text: "Why are plants producers?", path: `/catalog/${subject.id}/lessons/${lesson.id}` });
    const other = await c.createSubject({ title: "Cells", level: "" });
    await c.publish(other.id);
    await a.ask(ana.id, { text: "What is a membrane?", path: `/catalog/${other.id}` });
    expect((await questionTrends(db).trends({})).total).toBe(2);

    expect(await c.remove(subject.id)).toBe(true);
    expect(await c.subject(subject.id)).toBeUndefined();
    expect((await c.all()).map((s) => s.title)).toEqual(["Cells"]);
    expect(await l.get(lesson.id)).toBeUndefined();
    expect(await x.get(exercise.id)).toBeUndefined();
    expect(await x.latestPerStudent()).toEqual([]);
    expect(await l.openedByStudents()).toEqual([]);
    expect(await doneLessons(db, ana.id)).toEqual([]);
    expect((await a.conversations(ana.id)).length).toBe(2);
    const trends = await questionTrends(db).trends({});
    expect(trends.total).toBe(1);
    expect(trends.questions.map((q) => q.text)).toEqual(["What is a membrane?"]);
    expect((await c.auditLog()).at(-1)).toMatchObject({ item: "Ecology", action: "delete" });
    expect(await c.remove(subject.id)).toBe(false);
    expect(await c.remove("not-an-id")).toBe(false);
  });
});

describe("unpublishing and deleting a single Lesson", () => {
  it("unpublishing hides it and its Exercises from Students, keeps progress for republish, and is audited", async () => {
    const { db, c, l, x, subject, lesson, ana } = await setup();
    expect((await l.unpublish(lesson.id))?.status).toBe("draft");
    expect(await l.publishedLesson(lesson.id)).toBeUndefined();
    expect(await x.visible()).toEqual([]);
    expect(await doneLessons(db, ana.id)).toEqual([]);
    expect((await c.auditLog()).at(-1)).toMatchObject({ item: "Producers", subject_id: subject.id, action: "lesson-unpublish" });
    await l.publish(lesson.id);
    expect(await doneLessons(db, ana.id)).toEqual(["Ecology/Producers"]);
    const n = (await c.auditLog()).length;
    await l.unpublish(lesson.id);
    await l.unpublish(lesson.id);
    expect((await c.auditLog()).length).toBe(n + 1);
  });

  it("deleting removes it, its Exercises and Students' progress on them, leaves the rest of the Subject, and is audited", async () => {
    const { db, c, l, x, subject, module, lesson, exercise, ana } = await setup();
    const other = (await l.add(module.id, { title: "Consumers", body: "" }))!;
    await l.publish(other.id);
    expect(await l.remove(lesson.id)).toBe(true);
    expect(await l.get(lesson.id)).toBeUndefined();
    expect(await x.get(exercise.id)).toBeUndefined();
    expect(await x.latestPerStudent()).toEqual([]);
    expect(await l.openedBy(ana.id, subject.id)).toEqual(new Set());
    expect((await l.byModule(subject.id)).get(module.id)?.map((x) => x.title)).toEqual(["Consumers"]);
    expect((await c.auditLog()).at(-1)).toMatchObject({ item: "Producers", subject_id: subject.id, action: "lesson-delete" });
    expect(await l.remove(lesson.id)).toBe(false);
    void db;
  });
});

describe("unpublishing and deleting a single Exercise", () => {
  it("unpublishing keeps the Student's Attempt for republish; deleting removes it; both audited", async () => {
    const { c, x, subject, module, ana } = await setup();
    const input = await x.input({ title: "Name a decomposer", type: "multiple-choice", prompt: "Pick", points: "1", options: ["Fungi", "Owls"], correct: "0" });
    if (!input.ok) throw new Error(input.error);
    const e = (await x.create({ moduleId: module.id }, input.value))!;
    await x.publish(e.id);
    await x.submit(ana.id, e.id, { choice: "0" });
    await x.unpublish(e.id);
    expect((await x.visible()).map((v) => v.title)).not.toContain("Name a decomposer");
    await x.publish(e.id);
    expect((await x.latestScores(ana.id)).has(e.id)).toBe(true);
    await x.remove(e.id);
    expect((await x.latestScores(ana.id)).has(e.id)).toBe(false);
    const actions = (await c.auditLog()).filter((a) => a.subject_id === subject.id && a.item === "Name a decomposer").map((a) => a.action);
    expect(actions).toEqual(["exercise-publish", "exercise-unpublish", "exercise-publish", "exercise-delete"]);
  });
});
