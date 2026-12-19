import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";
import { PostgresRecords } from "./postgres-records";
import { MemoryRecords, type OutsideRecords } from "./records";

const migration = readFileSync(new URL("../../../migrations/20261219_02_outside_records.sql", import.meta.url), "utf8");
const at = (minute: number) => new Date(Date.UTC(2026, 8, 1, 8, minute));
const tenMinutes = 10 * 60_000;
const hour = 60 * 60_000;

const adapters: [string, () => Promise<OutsideRecords>][] = [
  ["in memory", async () => new MemoryRecords()],
  [
    "on Postgres",
    async () => {
      const db = new PGlite();
      await db.exec(migration);
      await db.exec(migration); // running it again changes nothing
      return new PostgresRecords(db);
    },
  ],
];

describe.each(adapters)("the outside services' records %s", (_, make) => {
  it("count Guard blocks per category, starting at zero", async () => {
    const records = await make();
    await records.addGuardBlock("abuse");
    await records.addGuardBlock("abuse");
    await records.addGuardBlock("personal");

    expect(await records.guardBlockCounts()).toEqual({ personal: 1, "special-category": 0, abuse: 2, "off-topic": 0 });
  });

  it("count AI failures within the window only", async () => {
    const records = await make();
    expect(await records.noteAiFailure(at(0), tenMinutes)).toBe(1);
    expect(await records.noteAiFailure(at(5), tenMinutes)).toBe(2);
    expect(await records.noteAiFailure(at(12), tenMinutes)).toBe(2);
    expect(await records.noteAiFailure(at(30), tenMinutes)).toBe(1);
  });

  it("let an alert of a kind be claimed once per cooldown", async () => {
    const records = await make();
    expect(await records.claimAlert("ai-failures", at(0), hour)).toBe(true);
    expect(await records.claimAlert("ai-failures", at(30), hour)).toBe(false);
    expect(await records.claimAlert("spending-limit", at(30), hour)).toBe(true);
    expect(await records.claimAlert("ai-failures", at(60), hour)).toBe(true);
  });
});
