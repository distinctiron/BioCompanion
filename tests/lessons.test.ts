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
    const x = await l.add(m.id, { title: "Diffusion", body: "First" });
    expect(await l.publishedLesson(x.id)).toBeUndefined();
    expect(await l.publishedOfSubject(s.id)).toEqual([]);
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
    const x = await l.add(m.id, { title: "T", body: "" });
    await l.publish(x.id);
    expect(await l.publishedLesson(x.id)).toBeUndefined();
  });

  it("remembers which Lessons a Student has opened", async () => {
    const { s, m, l } = await setup();
    const x = await l.add(m.id, { title: "T", body: "" });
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
