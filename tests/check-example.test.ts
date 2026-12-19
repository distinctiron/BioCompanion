import { afterEach, describe, expect, it } from "vitest";
import { checkExample } from "@/check/example";
import { app, resetApp } from "@/app-context";

const SUBJECT = "00000000-0000-4000-8000-000000000004";

async function seeded() {
  process.env.FACTORY_CHECK = "1";
  resetApp();
  return (await app()).db;
}
afterEach(() => {
  delete process.env.FACTORY_CHECK;
  resetApp();
});

describe("check: a route's placeholders stand for the seeded example", () => {
  it("in check mode [id] and [exerciseId] name the seeded Subject and its visualization-based Exercise", async () => {
    const db = await seeded();
    const ex = await checkExample(db, true, { subjectId: "[id]", exerciseId: "%5BexerciseId%5D" });
    expect(ex.subjectId).toBe(SUBJECT);
    const row = (await db.query<{ title: string }>("SELECT title FROM exercises WHERE id = $1", [ex.exerciseId]))[0];
    expect(row.title).toBe("Find the channel");
    expect(await checkExample(db, true, { subjectId: "%5Bid%5D" })).toEqual({ subjectId: SUBJECT, exerciseId: undefined });
  });

  it("in check mode real ids are left as they are", async () => {
    const db = await seeded();
    expect(await checkExample(db, true, { subjectId: "abc", exerciseId: "def" })).toEqual({ subjectId: "abc", exerciseId: "def" });
  });

  it("outside check mode a placeholder is left as it is, so the page is not found", async () => {
    const db = await seeded();
    expect(await checkExample(db, false, { subjectId: "[id]", exerciseId: "[exerciseId]" })).toEqual({ subjectId: "[id]", exerciseId: "[exerciseId]" });
  });
});
