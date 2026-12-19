import { describe, expect, it } from "vitest";
import { openCheckDatabase } from "@/db/database";
import { migrate } from "@/db/migrate";
import { catalog } from "@/catalog";
import { lessons, textBlocks } from "@/lessons";

async function setup() {
  const db = await openCheckDatabase({ seed: false });
  await migrate(db);
  const c = catalog(db);
  const s = await c.createSubject({ title: "Cells", level: "" });
  const m = await c.addModule(s.id, { name: "Membranes", summary: "" });
  return { db, c, s, m, l: lessons(db) };
}

describe("lessons", () => {
  it("a Draft Lesson is not found by Students; edits reach them only after Publish again", async () => {
    const { c, s, m, l } = await setup();
    await c.publish(s.id);
    const x = (await l.add(m.id, { title: "Diffusion", body: "First" }))!;
    expect(await l.publishedLesson(x.id)).toBeUndefined();
    expect((await l.subjectForStudent("00000000-0000-0000-0000-000000000001", s.id))?.modules[0].lessons).toEqual([]);
    await l.publish(x.id);
    expect((await l.publishedLesson(x.id))?.body).toBe("First");
    await l.save(x.id, { title: "Diffusion 2", body: "Second" });
    expect(await l.publishedLesson(x.id)).toMatchObject({ title: "Diffusion", body: "First" });
    expect((await l.get(x.id))?.body).toBe("Second");
    await l.publish(x.id);
    expect(await l.publishedLesson(x.id)).toMatchObject({ title: "Diffusion 2", body: "Second" });
    expect(await l.publishedLesson("nope")).toBeUndefined();
  });

  it("a Lesson of a Draft Subject is not found even when published", async () => {
    const { m, l } = await setup();
    const x = (await l.add(m.id, { title: "T", body: "" }))!;
    await l.publish(x.id);
    expect(await l.publishedLesson(x.id)).toBeUndefined();
  });

  it("remembers which Lessons a Student has opened", async () => {
    const { s, m, l } = await setup();
    const x = (await l.add(m.id, { title: "T", body: "" }))!;
    const p = "00000000-0000-0000-0000-000000000001";
    expect((await l.openedBy(p, s.id)).size).toBe(0);
    await l.markOpened(p, x.id);
    await l.markOpened(p, x.id);
    expect([...(await l.openedBy(p, s.id))]).toEqual([x.id]);
  });

  it("splits text into blocks with optional headings, as plain text", () => {
    expect(textBlocks("## What\nIt is <b>x</b>\n\nSecond")).toEqual([{ heading: "What", text: "It is <b>x</b>" }, { text: "Second" }]);
  });
});

describe("lesson flow operations", () => {
  it("add answers undefined for an unknown Module", async () => {
    const { l } = await setup();
    expect(await l.add("00000000-0000-4000-8000-0000000000ff", { title: "T", body: "" })).toBeUndefined();
    expect(await l.add("not-an-id", { title: "T", body: "" })).toBeUndefined();
  });

  it("save with publish saves and publishes at once; unknown Lessons are not found", async () => {
    const { c, s, m, l } = await setup();
    await c.publish(s.id);
    const x = (await l.add(m.id, { title: "A", body: "One" }))!;
    expect((await l.save(x.id, { title: "A", body: "Two" }))?.status).toBe("draft");
    expect(await l.publishedLesson(x.id)).toBeUndefined();
    expect((await l.save(x.id, { title: "B", body: "Three" }, { publish: true }))?.status).toBe("published");
    expect(await l.publishedLesson(x.id)).toMatchObject({ title: "B", body: "Three" });
    expect(await l.save("00000000-0000-4000-8000-0000000000ff", { title: "B", body: "" })).toBeUndefined();
  });

  it("byModule groups a Subject's Lessons under each Module, in order", async () => {
    const { c, s, m, l } = await setup();
    const m2 = await c.addModule(s.id, { name: "Second", summary: "" });
    const a = (await l.add(m.id, { title: "A", body: "" }))!;
    const b = (await l.add(m.id, { title: "B", body: "" }))!;
    const z = (await l.add(m2.id, { title: "Z", body: "" }))!;
    const g = await l.byModule(s.id);
    expect(g.get(m.id)?.map((x) => x.id)).toEqual([a.id, b.id]);
    expect(g.get(m2.id)?.map((x) => x.id)).toEqual([z.id]);
  });

  it("subjectForStudent: a Published Subject's Modules with their Published Lessons and which are Done", async () => {
    const { c, s, m, l } = await setup();
    const p = "00000000-0000-0000-0000-000000000001";
    const a = (await l.add(m.id, { title: "A", body: "" }))!;
    await l.add(m.id, { title: "Draft", body: "" });
    await l.publish(a.id);
    expect(await l.subjectForStudent(p, s.id)).toBeUndefined();
    await c.publish(s.id);
    await l.markOpened(p, a.id);
    const v = (await l.subjectForStudent(p, s.id))!;
    expect(v.subject.title).toBe("Cells");
    expect(v.modules).toEqual([expect.objectContaining({ id: m.id, name: "Membranes", lessons: [{ id: a.id, title: "A", done: true }] })]);
  });

  it("openForStudent: only a Published Lesson of that Published Subject opens, and opening counts it as opened", async () => {
    const { c, s, m, l } = await setup();
    const other = await c.createSubject({ title: "Other", level: "" });
    await c.publish(other.id);
    const p = "00000000-0000-0000-0000-000000000001";
    const a = (await l.add(m.id, { title: "A", body: "Text" }))!;
    expect(await l.openForStudent(p, s.id, a.id)).toBeUndefined();
    await l.publish(a.id);
    expect(await l.openForStudent(p, s.id, a.id)).toBeUndefined(); // Subject still a Draft
    await c.publish(s.id);
    expect(await l.openForStudent(p, other.id, a.id)).toBeUndefined();
    expect((await l.openedBy(p, s.id)).size).toBe(0);
    const v = (await l.openForStudent(p, s.id, a.id))!;
    expect(v.subject.title).toBe("Cells");
    expect(v.lesson).toMatchObject({ title: "A", body: "Text" });
    expect([...(await l.openedBy(p, s.id))]).toEqual([a.id]);
    expect(await l.openForStudent(p, s.id, "not-an-id")).toBeUndefined();
  });
});
