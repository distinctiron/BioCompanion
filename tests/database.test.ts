import { describe, expect, it } from "vitest";
import { openCheckDatabase } from "@/db/database";
import { migrate } from "@/db/migrate";
import { people } from "@/people";
import { exercises } from "@/exercises";

describe("database and migrations", () => {
  it("migrations run on a fresh database and again safely when there is nothing to do", async () => {
    const db = await openCheckDatabase({ seed: false });
    await migrate(db);
    await migrate(db);
    const p = people(db);
    const made = await p.findOrCreate({ email: "Ana@School.dk", name: "Ana", role: "Student" });
    const again = await p.findOrCreate({ email: "ana@school.dk", name: "Ana B", role: "Student" });
    expect(again.id).toBe(made.id);
    expect(made.id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("check mode starts with one seeded person for each role", async () => {
    const db = await openCheckDatabase();
    const p = people(db);
    expect((await p.seeded("Teacher"))?.role).toBe("Teacher");
    expect((await p.seeded("Student"))?.role).toBe("Student");
  });

  it("each person keeps the language they chose", async () => {
    const db = await openCheckDatabase();
    const p = people(db);
    const s = (await p.seeded("Student"))!;
    expect(s.language).toBe("en");
    await p.setLanguage(s.id, "da");
    expect((await p.byId(s.id))?.language).toBe("da");
  });
});

describe("check-mode seed for short answers", () => {
  it("holds a published short-answer Exercise at the same address on every start, with the seeded Student's AI-marked Attempt", async () => {
    const find = async () => {
      const db = await openCheckDatabase();
      const [row] = await db.query<{ id: string; subject_id: string }>(
        "SELECT e.id, m.subject_id FROM exercises e JOIN modules m ON m.id = e.module_id WHERE e.type = 'short-answer'",
      );
      return { db, row };
    };
    const first = await find();
    const second = await find();
    expect(first.row).toBeDefined();
    expect(second.row).toEqual(first.row);
    const student = (await people(first.db).seeded("Student"))!;
    const latest = await exercises(first.db).latest(student.id, first.row.id);
    expect(latest?.aiMarked).toBe(true);
    expect(latest?.answer).toBeTruthy();
  });
});
