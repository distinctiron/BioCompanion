import { describe, expect, it } from "vitest";
import { openCheckDatabase } from "@/db/database";
import { migrate } from "@/db/migrate";
import { classes, inviteLink, joiningOpen, schoolToday } from "@/class";

async function fresh() {
  const db = await openCheckDatabase({ seed: false });
  await migrate(db);
  return classes(db);
}

describe("the Class", () => {
  it("is made once, with an 8-character Join code", async () => {
    const store = await fresh();
    expect(await store.get()).toBeUndefined();
    const made = await store.create({ name: "Biology 2.g", level: "2.g" });
    expect(made.joinCode).toMatch(/^[A-Z0-9]{8}$/);
    const again = await store.create({ name: "Other", level: "x" });
    expect(again.name).toBe("Biology 2.g");
  });
  it("resetting gives a new code, and the old one no longer finds the Class", async () => {
    const store = await fresh();
    const { joinCode } = await store.create({ name: "B", level: "1" });
    const next = await store.resetCode();
    expect(next).not.toBe(joinCode);
    expect((await store.get())!.joinCode).toBe(next);
    expect(inviteLink("http://x/", next)).toBe(`http://x/join/${next}`);
  });
  it("joining closes by date or by the switch", async () => {
    const store = await fresh();
    await store.create({ name: "B", level: "1" });
    await store.update({ name: "B", level: "1", joiningClosesOn: "2026-12-01", joiningClosed: false });
    const klass = (await store.get())!;
    expect(joiningOpen(klass, "2026-12-01")).toBe(true);
    expect(joiningOpen(klass, "2026-12-02")).toBe(false);
    await store.update({ name: "B", level: "1", joiningClosesOn: null, joiningClosed: true });
    expect(joiningOpen((await store.get())!, "2026-01-01")).toBe(false);
  });
  it("save creates once, then updates", async () => {
    const store = await fresh();
    const input = { name: "B", level: "1", joiningClosesOn: null, joiningClosed: false };
    expect(await store.save(input)).toEqual({ created: true });
    expect(await store.save({ ...input, name: "C" })).toEqual({ created: false });
    expect((await store.get())!.name).toBe("C");
  });
  it("the closing day ends at midnight in the school's time zone", () => {
    expect(schoolToday(new Date("2026-06-01T22:30:00Z"))).toBe("2026-06-02");
    expect(schoolToday(new Date("2026-12-01T22:30:00Z"))).toBe("2026-12-01");
  });
});
