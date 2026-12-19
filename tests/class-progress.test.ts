import { describe, expect, it } from "vitest";
import { openCheckDatabase } from "@/db/database";
import { migrate } from "@/db/migrate";
import { catalog } from "@/catalog";
import { lessons } from "@/lessons";
import { people } from "@/people";
import { exercises, exerciseInput } from "@/exercises";
import { classProgress, MIN_STUDENTS, STRUGGLING_BELOW } from "@/class-progress";

async function setup(studentCount: number) {
  const db = await openCheckDatabase({ seed: false });
  await migrate(db);
  const c = catalog(db);
  const s = await c.createSubject({ title: "Cells", level: "" });
  await c.publish(s.id);
  const m = await c.addModule(s.id, { name: "Energy", summary: "" });
  const lesson = (await lessons(db).add(m.id, { title: "ATP", body: "" }))!;
  const r = exerciseInput({ title: "Q1", type: "multiple-choice", prompt: "Which?", options: ["A", "B"], correct: "0" });
  if (!r.ok) throw new Error(r.error);
  const x = exercises(db);
  const e = (await x.create({ lessonId: lesson.id }, r.value))!;
  await lessons(db).publish(lesson.id);
  const students = [];
  for (let i = 0; i < studentCount; i++) students.push(await people(db).findOrCreate({ email: `s${i}@x.example`, name: `Student Number${i}`, role: "Student" }));
  return { db, x, e, students };
}

describe("class progress", () => {
  it("hides every figure until 5 distinct Students have an Attempt", async () => {
    const { db, x, e, students } = await setup(6);
    for (const st of students.slice(0, MIN_STUDENTS - 1)) await x.submit(st.id, e.id, { choice: "0" });
    await x.submit(students[0].id, e.id, { choice: "1" }); // a retry by the same Student is not a fifth Student
    const before = await classProgress(db);
    expect(before.subjects[0].figures).toBeNull();
    expect(before.subjects[0].lessons[0].exercises[0].figures).toBeNull();
    expect(before.struggling).toEqual([]);
  });
  it("uses each Student's latest Attempt, and shows no Student", async () => {
    const { db, x, e, students } = await setup(6);
    await x.submit(students[0].id, e.id, { choice: "1" });
    await x.submit(students[0].id, e.id, { choice: "0" }); // latest: 100, one retry
    for (const st of students.slice(1, 4)) await x.submit(st.id, e.id, { choice: "0" });
    await x.submit(students[4].id, e.id, { choice: "1" });
    const p = await classProgress(db);
    expect(p.subjects[0].lessons[0].exercises[0].figures).toEqual({ averageScore: 80, shareRight: 80, averageCompletion: 83, averageRetries: 0.2 });
    expect(p.struggling).toEqual([]); // 80% is not below the struggling threshold
    const text = JSON.stringify(p);
    for (const st of students) expect(text).not.toContain(st.id), expect(text).not.toContain(st.email), expect(text).not.toContain(st.name);
  });
  it("gives class-wide totals, Module progress, the Module of a struggling Exercise and the weakest Lessons", async () => {
    const { db, x, e, students } = await setup(5);
    const lesson = lessons(db);
    for (const st of students) {
      await x.submit(st.id, e.id, { choice: "1" });
      await lesson.markOpened(st.id, (await lesson.publishedTitles())[0].id);
    }
    const p = await classProgress(db);
    expect(p.totals).toEqual({ averageScore: 0, overallCompletion: 100, lessonsCompleted: 100, exercisesCompleted: 100 });
    expect(p.subjects[0].modules).toEqual([expect.objectContaining({ name: "Energy", completion: 100 })]);
    expect(p.subjects[0].lessonsCompleted).toBe(100);
    expect(p.struggling[0]).toMatchObject({ title: "Q1", subject: "Cells", module: "Energy" });
    expect(p.weakest).toEqual([expect.objectContaining({ title: "ATP", subject: "Cells", averageScore: 0 })]);
    expect((await classProgress(db, { subjectId: "00000000-0000-4000-8000-000000000000" })).subjects).toEqual([]);
  });
  it("hides the totals until 5 Students have tried something", async () => {
    const { db, x, e, students } = await setup(5);
    await x.submit(students[0].id, e.id, { choice: "0" });
    expect((await classProgress(db)).totals).toEqual({ averageScore: null, overallCompletion: null, lessonsCompleted: null, exercisesCompleted: null });
  });
  it("counts only Attempts and Lesson opens within the chosen period", async () => {
    const { db, x, e, students } = await setup(5);
    const lesson = lessons(db);
    const lessonId = (await lesson.publishedTitles())[0].id;
    for (const st of students) {
      await x.submit(st.id, e.id, { choice: "0" });
      await lesson.markOpened(st.id, lessonId);
    }
    // Two Students' work was two months ago: outside This week and This month, inside All time.
    for (const st of students.slice(0, 2)) {
      await db.query("UPDATE attempts SET at = now() - interval '60 days' WHERE person_id = $1", [st.id]);
      await db.query("UPDATE lesson_opens SET at = now() - interval '60 days' WHERE person_id = $1", [st.id]);
    }
    expect((await classProgress(db, { period: "all" })).totals.averageScore).toBe(100);
    expect((await classProgress(db)).totals.averageScore).toBe(100);
    expect((await classProgress(db, { period: "month" })).totals).toEqual({ averageScore: null, overallCompletion: null, lessonsCompleted: null, exercisesCompleted: null });
    expect((await classProgress(db, { period: "week" })).subjects[0].figures).toBeNull();
  });
  it("counts a Lesson as done when all its Exercises are done, not when it is only opened", async () => {
    const { db, x, e, students } = await setup(5);
    const lesson = lessons(db);
    const lessonId = (await lesson.publishedTitles())[0].id;
    for (const st of students) await lesson.markOpened(st.id, lessonId);
    const opened = await classProgress(db);
    expect(opened.totals.lessonsCompleted).toBe(0);
    expect(opened.subjects[0].lessonsCompleted).toBe(0);
    for (const st of students) await x.submit(st.id, e.id, { choice: "1" });
    expect((await classProgress(db)).totals.lessonsCompleted).toBe(100);
  });
  it("shows a Lesson with no Exercises, done once opened, with no score figures", async () => {
    const { db, students } = await setup(5);
    const lesson = lessons(db);
    const m = (await catalog(db).allModules())[0];
    const reading = (await lesson.add(m.id, { title: "Reading only", body: "" }))!;
    await lesson.publish(reading.id);
    const hidden = (await classProgress(db)).subjects[0].lessons.find((l) => l.title === "Reading only");
    expect(hidden).toMatchObject({ figures: null, exercises: [], completion: null });
    for (const st of students.slice(0, 4)) await lesson.markOpened(st.id, reading.id);
    expect((await classProgress(db)).subjects[0].lessons.find((l) => l.title === "Reading only")!.completion).toBeNull();
    await lesson.markOpened(students[4].id, reading.id);
    const p = await classProgress(db);
    expect(p.subjects[0].lessons.find((l) => l.title === "Reading only")).toMatchObject({ figures: null, exercises: [], completion: 100 });
    expect(p.subjects[0].lessonsCompleted).toBe(50);
  });
  it("lists as struggling only items whose average Score is below the threshold", async () => {
    const { db, x, e, students } = await setup(5);
    for (const st of students) await x.submit(st.id, e.id, { choice: "0" });
    const p = await classProgress(db);
    expect(p.subjects[0].lessons[0].exercises[0].figures?.averageScore).toBe(100);
    expect(p.struggling).toEqual([]);
    expect(p.weakest).toEqual([]);
    expect(STRUGGLING_BELOW).toBeGreaterThan(0);
  });
  it("compares the average Score with the period before, and gives a trend of overall completion", async () => {
    const { db, x, e, students } = await setup(5);
    for (const st of students) await x.submit(st.id, e.id, { choice: "1" });
    await db.query("UPDATE attempts SET at = now() - interval '45 days'");
    for (const st of students) await x.submit(st.id, e.id, { choice: "0" });
    const month = await classProgress(db, { period: "month" });
    expect(month.totals.averageScore).toBe(100);
    expect(month.scoreChange).toBe(100);
    expect(month.completionTrend).toEqual([null, null, null, null, 100, 100]);
    const all = await classProgress(db, { period: "all" });
    expect(all.scoreChange).toBe(100);
    expect(all.completionTrend.at(-1)).toBe(all.totals.overallCompletion);
    const fresh = await setup(5);
    for (const st of fresh.students) await fresh.x.submit(st.id, fresh.e.id, { choice: "0" });
    expect((await classProgress(fresh.db, { period: "month" })).scoreChange).toBeNull();
  });
});
