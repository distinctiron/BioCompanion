import { describe, expect, it } from "vitest";
import { openCheckDatabase } from "@/db/database";
import { migrate } from "@/db/migrate";
import { classes } from "@/class";
import { joining } from "@/joining";
import { studentAccounts } from "@/student-accounts";
import { catalog } from "@/catalog";
import { exercises, exerciseInput } from "@/exercises";
import { flags } from "@/flags";
import { shortAnswerMarker } from "@/marking";
import { assistant } from "@/assistant";
import { people } from "@/people";
import { standInOutside } from "@/server/outside/stand-ins";
import { roster } from "@/roster";
import type { Mailer } from "@/services";

async function setup() {
  const db = await openCheckDatabase({ seed: false });
  await migrate(db);
  const klass = await classes(db).create({ name: "Biology 2.g", level: "2.g" });
  const join = async (first: string, email: string, ip: string) => {
    const made = await joining(db).signUp(
      { code: klass.joinCode, firstName: first, lastName: "Patel", email, password: "photosynthesis", confirm: "photosynthesis", agreed: true },
      ip,
    );
    if (!made.ok) throw new Error("no sign-up");
    return made.person;
  };
  const maya = await join("Maya", "maya@school.example", "1.2.3.4");
  const raj = await join("Raj", "raj@school.example", "1.2.3.5");
  const teacher = await people(db).findOrCreate({ email: "t@school.example", name: "Teach", role: "Teacher" });
  const so = standInOutside();
  const x = exercises(db, shortAnswerMarker(so.outside.ai));
  const c = catalog(db);
  const s = await c.createSubject({ title: "Cells", level: "" });
  await c.publish(s.id);
  const m = await c.addModule(s.id, { name: "Energy", summary: "" });
  const input = exerciseInput({ title: "Why ATP", type: "short-answer", prompt: "What does the mitochondrion do?", modelAnswer: "It makes ATP", points: "1" });
  if (!input.ok) throw new Error(input.error);
  const e = (await x.create({ moduleId: m.id }, input.value))!;
  await x.publish(e.id);
  const mailer: Mailer = { async send() {} };
  return { db, maya, raj, teacher, x, e, c, ai: assistant(db, so.outside.ai, () => new Date()), accounts: studentAccounts(db, mailer) };
}

describe("removing a Student from the Class", () => {
  it("deletes the account with its Attempts, Flags and Conversations, and nobody else's", async () => {
    const { db, maya, raj, x, e, ai, accounts } = await setup();
    await x.submit(maya.id, e.id, { answer: "It stores water" });
    await flags(db).flag(maya.id, e.id, "I meant energy");
    await ai.ask(maya.id, { text: "What is osmosis?", path: "/catalog" });
    await x.submit(raj.id, e.id, { answer: "It makes ATP" });

    expect(await roster(db).remove(maya.id)).toBe("removed");

    expect(await people(db).byId(maya.id)).toBeUndefined();
    expect(await accounts.signIn("maya@school.example", "photosynthesis")).toBeUndefined();
    expect(await x.latest(maya.id, e.id)).toBeUndefined();
    expect(await flags(db).forStudent(maya.id)).toEqual([]);
    expect(await ai.conversations(maya.id)).toEqual([]);
    expect((await db.query("SELECT 1 FROM attempts WHERE person_id = $1", [maya.id])).length).toBe(0);
    expect((await roster(db).list()).map((r) => r.id)).toEqual([raj.id]);
    expect(await x.latest(raj.id, e.id)).toBeDefined();
  });

  it("writes an audit entry with when it happened, holding nothing that names the Student", async () => {
    const { db, maya, c } = await setup();
    const before = Date.now();
    await roster(db).remove(maya.id);
    const entries = (await c.auditLog()).filter((a) => a.action === "remove-student");
    expect(entries).toHaveLength(1);
    expect(new Date(entries[0].at).getTime()).toBeGreaterThanOrEqual(before - 1000);
    expect(JSON.stringify(entries)).not.toMatch(/Maya|maya@|Patel/);
    expect(JSON.stringify(entries)).not.toContain(maya.id);
  });

  it("removes only Students: the Teacher, an unknown id or a malformed one is not found and writes nothing", async () => {
    const { db, teacher, c } = await setup();
    expect(await roster(db).remove(teacher.id)).toBe("not-found");
    expect(await roster(db).remove("00000000-0000-4000-8000-000000000000")).toBe("not-found");
    expect(await roster(db).remove("not-an-id")).toBe("not-found");
    expect(await people(db).byId(teacher.id)).toBeDefined();
    expect((await c.auditLog()).filter((a) => a.action === "remove-student")).toEqual([]);
  });
});
