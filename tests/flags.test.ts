import { describe, expect, it } from "vitest";
import { openCheckDatabase } from "@/db/database";
import { migrate } from "@/db/migrate";
import { catalog } from "@/catalog";
import { people } from "@/people";
import { exercises, exerciseInput } from "@/exercises";
import { flags } from "@/flags";

async function fresh() {
  const db = await openCheckDatabase({ seed: false });
  await migrate(db);
  return db;
}

describe("flags", () => {
  it("counts no Flag waiting when nobody has flagged anything", async () => {
    expect(await flags(await fresh()).waitingCount()).toBe(0);
  });

  it("counts only the Flags still waiting for the Teacher's review", async () => {
    const db = await fresh();
    const c = catalog(db);
    const s = await c.createSubject({ title: "Cells", level: "" });
    await c.publish(s.id);
    const m = await c.addModule(s.id, { name: "Energy", summary: "" });
    const r = exerciseInput({ title: "Q1", type: "multiple-choice", prompt: "Which?", options: ["A", "B"], correct: "0" });
    if (!r.ok) throw new Error(r.error);
    const x = exercises(db);
    const e = (await x.create({ moduleId: m.id }, r.value))!;
    await x.publish(e.id);
    const st = await people(db).findOrCreate({ email: "s@x.example", name: "S", role: "Student" });
    await x.submit(st.id, e.id, { choice: "1" });
    const [attempt] = await db.query<{ id: string }>("SELECT id FROM attempts");
    // Flags are raised on the Exercise page (ticket 17); here they are put in place directly.
    for (const status of ["waiting", "waiting", "kept", "changed", "withdrawn"])
      await db.query("INSERT INTO flags (id, attempt_id, status) VALUES (gen_random_uuid(), $1, $2)", [attempt.id, status]);
    expect(await flags(db).waitingCount()).toBe(2);
  });
});
