import { describe, expect, it } from "vitest";
import { openCheckDatabase } from "@/db/database";
import { migrate } from "@/db/migrate";
import { people } from "@/people";
import { roster } from "@/roster";

describe("the roster", () => {
  it("lists Students with only name, join date and last active date", async () => {
    const db = await openCheckDatabase({ seed: false });
    await migrate(db);
    const p = people(db);
    await p.findOrCreate({ email: "t@x.example", name: "Teach", role: "Teacher" });
    const ada = await p.findOrCreate({ email: "ada@x.example", name: "Ada", role: "Student" });
    await p.findOrCreate({ email: "bo@x.example", name: "Bo", role: "Student" });
    await roster(db).markActive(ada.id);
    const rows = await roster(db).list();
    expect(rows.map((r) => r.name)).toEqual(["Ada", "Bo"]);
    expect(Object.keys(rows[0]).sort()).toEqual(["id", "joinedAt", "lastActiveAt", "name"]);
    expect(rows[0].id).toBe(ada.id);
    expect(rows[0].lastActiveAt).toBeInstanceOf(Date);
    expect(rows[1].lastActiveAt).toBeNull();
    expect(await roster(db).list("bo")).toHaveLength(1);
  });
});
