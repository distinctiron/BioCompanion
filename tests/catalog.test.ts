import { describe, expect, it } from "vitest";
import { openCheckDatabase } from "@/db/database";
import { catalog, matching } from "@/catalog";

describe("catalog", () => {
  it("a Subject is a Draft until published; only Published ones are listed to Students; publishing writes an audit entry", async () => {
    const db = await openCheckDatabase({ seed: false });
    const { migrate } = await import("@/db/migrate");
    await migrate(db);
    const c = catalog(db);
    const s = await c.createSubject({ title: "Genetics", level: "2.g" });
    expect(s.status).toBe("draft");
    expect(await c.published()).toEqual([]);
    expect(await c.publishedSubject(s.id)).toBeUndefined();
    expect((await c.subject(s.id))?.title).toBe("Genetics");
    await c.publish(s.id);
    expect((await c.published()).map((x) => x.title)).toEqual(["Genetics"]);
    expect((await c.publishedSubject(s.id))?.level).toBe("2.g");
    const audit = await c.auditLog();
    expect(audit).toHaveLength(1);
    expect(audit[0]).toMatchObject({ item: "Genetics", action: "publish" });
    expect(audit[0].at).toBeTruthy();
    expect(await c.levels()).toEqual(["2.g"]);
  });

  it("Modules are named and kept in order, and can be moved", async () => {
    const db = await openCheckDatabase({ seed: false });
    const { migrate } = await import("@/db/migrate");
    await migrate(db);
    const c = catalog(db);
    const s = await c.createSubject({ title: "Cells", level: "Year 9" });
    const a = await c.addModule(s.id, { name: "Structure", summary: "" });
    const b = await c.addModule(s.id, { name: "Membranes", summary: "x" });
    expect((await c.modules(s.id)).map((m) => m.name)).toEqual(["Structure", "Membranes"]);
    await c.moveModule(b.id, "up");
    expect((await c.modules(s.id)).map((m) => m.name)).toEqual(["Membranes", "Structure"]);
    await c.moveModule(b.id, "up");
    expect((await c.modules(s.id)).map((m) => m.name)).toEqual(["Membranes", "Structure"]);
    await c.renameModule(a.id, { name: "Organelles", summary: "s" });
    expect((await c.modules(s.id))[1]).toMatchObject({ name: "Organelles", summary: "s" });
  });

  it("publish history is kept per Subject id, so renaming or a twin title does not mix it up", async () => {
    const db = await openCheckDatabase({ seed: false });
    const { migrate } = await import("@/db/migrate");
    await migrate(db);
    const c = catalog(db);
    const a = await c.createSubject({ title: "Twin", level: "" });
    const b = await c.createSubject({ title: "Twin", level: "" });
    await c.publish(a.id);
    await c.updateSubject(a.id, { title: "Renamed", level: "" });
    expect((await c.publishHistory(a.id)).map((e) => e.item)).toEqual(["Twin"]);
    expect(await c.publishHistory(b.id)).toEqual([]);
    expect(await c.publishHistory("not-an-id")).toEqual([]);
  });

  it("owns id validation and input normalisation", async () => {
    const c = catalog(await openCheckDatabase({ seed: false }));
    expect(c.isId("00000000-0000-0000-0000-000000000000")).toBe(true);
    expect(c.isId("x")).toBe(false);
    expect(c.subjectInput({ title: "  A ", level: " 1.g " })).toEqual({ title: "A", level: "1.g" });
    expect(c.subjectInput({ title: "  ", level: "" })).toBeUndefined();
    expect(c.moduleInput({ name: " M ", summary: null })).toEqual({ name: "M", summary: "" });
    expect(c.moduleInput({ name: "", summary: "" })).toBeUndefined();
  });

  it("the app bar's search lists Subjects by title and, given the Modules, by a Module's name", async () => {
    const c = catalog(await openCheckDatabase());
    const botany = await c.createSubject({ title: "Botany", level: "1.g" });
    const zoology = await c.createSubject({ title: "Zoology", level: "2.g" });
    await c.addModule(zoology.id, { name: "Arthropods", summary: "" });
    const all = await c.all();
    expect(matching(all, "  ")).toEqual(all);
    expect(matching(all, " BOTAN ").map((s) => s.id)).toEqual([botany.id]);
    expect(matching(all, "arthro")).toEqual([]);
    expect(matching(all, "arthro", await c.allModules()).map((s) => s.id)).toEqual([zoology.id]);
    expect(matching(await c.published(), "botan")).toEqual([]);
  });
});
