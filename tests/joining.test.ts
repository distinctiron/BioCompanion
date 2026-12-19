import { describe, expect, it } from "vitest";
import { openCheckDatabase } from "@/db/database";
import { migrate } from "@/db/migrate";
import { classes } from "@/class";
import { joining } from "@/joining";

async function fresh() {
  const db = await openCheckDatabase({ seed: false });
  await migrate(db);
  const klass = await classes(db).create({ name: "Biology 2.g", level: "2.g" });
  return { db, klass, join: joining(db) };
}

describe("checking a Join code", () => {
  it("accepts the Class's code, however it is typed, and names the Class", async () => {
    const { klass, join } = await fresh();
    const typed = `${klass.joinCode.slice(0, 4).toLowerCase()}-${klass.joinCode.slice(4)} `;
    expect(await join.check(typed, "1.2.3.4")).toEqual({ ok: true, code: klass.joinCode, className: "Biology 2.g", level: "2.g", teacherName: null });
  });
  it("refuses a wrong code", async () => {
    const { join } = await fresh();
    expect(await join.check("ZZZZZZZZ", "1.2.3.4")).toEqual({ ok: false, reason: "wrong" });
  });
  it("says a code that was reset is no longer valid", async () => {
    const { db, klass, join } = await fresh();
    await classes(db).resetCode();
    expect(await join.check(klass.joinCode, "1.2.3.4")).toEqual({ ok: false, reason: "reset" });
  });
  it("refuses the right code once joining is closed, by the switch or by the date", async () => {
    const { db, klass, join } = await fresh();
    await classes(db).update({ name: "Biology 2.g", level: "2.g", joiningClosesOn: null, joiningClosed: true });
    expect(await join.check(klass.joinCode, "1.2.3.4")).toEqual({ ok: false, reason: "closed" });
    await classes(db).update({ name: "Biology 2.g", level: "2.g", joiningClosesOn: "2020-01-01", joiningClosed: false });
    expect(await join.check(klass.joinCode, "1.2.3.4")).toEqual({ ok: false, reason: "closed" });
  });
});

describe("guessing Join codes", () => {
  it("refuses the 21st wrong code from one address within an hour, even if it is right, but not other addresses", async () => {
    const { klass, join } = await fresh();
    for (let i = 0; i < 20; i++) expect(await join.check(`WRONG${i}`, "6.6.6.6")).toEqual({ ok: false, reason: "wrong" });
    expect(await join.check("WRONGXX", "6.6.6.6")).toEqual({ ok: false, reason: "tooMany" });
    expect(await join.check(klass.joinCode, "6.6.6.6")).toEqual({ ok: false, reason: "tooMany" });
    expect((await join.check(klass.joinCode, "7.7.7.7")).ok).toBe(true);
  });
  it("right codes do not count against an address", async () => {
    const { klass, join } = await fresh();
    for (let i = 0; i < 25; i++) expect((await join.check(klass.joinCode, "6.6.6.6")).ok).toBe(true);
  });
  it("takes the address from the first x-forwarded-for entry", async () => {
    const { requestAddress } = await import("@/joining");
    expect(requestAddress(new Headers({ "x-forwarded-for": "198.51.100.66, ::1" }))).toBe("198.51.100.66");
    expect(requestAddress(new Headers({ "x-real-ip": "1.1.1.1" }))).toBe("1.1.1.1");
    expect(requestAddress(new Headers())).toBe("unknown");
  });
});
