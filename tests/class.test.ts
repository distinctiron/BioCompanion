import { describe, expect, it } from "vitest";
import { openCheckDatabase } from "@/db/database";
import { migrate } from "@/db/migrate";
import { classes, inviteLink, joiningOpen } from "@/class";

async function fresh() {
  const db = await openCheckDatabase({ seed: false });
  await migrate(db);
  return classes(db);
}

describe("the Class", () => {
  it("is made once, with an 8-character Join code", async () => {
    const c = await fresh();
    expect(await c.get()).toBeUndefined();
    const made = await c.create({ name: "Biology 2.g", level: "2.g" });
    expect(made.joinCode).toMatch(/^[A-Z0-9]{8}$/);
    const again = await c.create({ name: "Other", level: "x" });
    expect(again.name).toBe("Biology 2.g");
  });
  it("resetting gives a new code, and the old one no longer finds the Class", async () => {
    const c = await fresh();
    const { joinCode } = await c.create({ name: "B", level: "1" });
    const next = await c.resetCode();
    expect(next).not.toBe(joinCode);
    expect(await c.byCode(joinCode)).toBeUndefined();
    expect(await c.byCode(next.toLowerCase())).toBeDefined();
    expect(inviteLink("http://x/", next)).toBe(`http://x/join/${next}`);
  });
  it("joining closes by date or by the switch", async () => {
    const c = await fresh();
    await c.create({ name: "B", level: "1" });
    await c.update({ name: "B", level: "1", joiningClosesOn: "2026-12-01", joiningClosed: false });
    const cl = (await c.get())!;
    expect(joiningOpen(cl, "2026-12-01")).toBe(true);
    expect(joiningOpen(cl, "2026-12-02")).toBe(false);
    await c.update({ name: "B", level: "1", joiningClosesOn: null, joiningClosed: true });
    expect(joiningOpen((await c.get())!, "2026-01-01")).toBe(false);
  });
});
