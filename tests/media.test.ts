import { describe, expect, it } from "vitest";
import { openCheckDatabase } from "@/db/database";
import { migrate } from "@/db/migrate";
import { catalog } from "@/catalog";
import { lessons } from "@/lessons";
import { media } from "@/media";
import { outsideServices } from "@/services";
import { readSettings } from "@/settings";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
const text = (s: string) => new TextEncoder().encode(s);

async function setup(now = () => Date.now()) {
  const db = await openCheckDatabase({ seed: false });
  await migrate(db);
  const store = outsideServices(readSettings({ FACTORY_CHECK: "1" })).media;
  const c = catalog(db);
  const s = await c.createSubject({ title: "Cells", level: "" });
  const m = await c.addModule(s.id, { name: "Membranes", summary: "" });
  const l = lessons(db);
  return { db, c, s, m, l, md: media(db, store, "secret", now) };
}

describe("media", () => {
  it("takes GLB, PNG, JPG and MP4 by their contents, and refuses HTML or SVG named .png", async () => {
    const { md } = await setup();
    expect(await md.upload({ title: "Cell", filename: "cell.png", data: PNG })).toMatchObject({ ok: true });
    expect(await md.upload({ title: "x", filename: "x.png", data: text("<html><script>alert(1)</script>") })).toMatchObject({ ok: false });
    expect(await md.upload({ title: "x", filename: "x.png", data: text('<svg xmlns="http://www.w3.org/2000/svg"/>') })).toMatchObject({ ok: false });
    expect(await md.upload({ title: "x", filename: "x.svg", data: PNG })).toMatchObject({ ok: false });
    expect(await md.upload({ title: " ", filename: "x.png", data: PNG })).toMatchObject({ ok: false });
    expect(await md.upload({ title: "m", filename: "m.glb", data: text("glTF\x02\x00\x00\x00") })).toMatchObject({ ok: true });
    expect(await md.upload({ title: "v", filename: "v.mp4", data: new Uint8Array([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 1]) })).toMatchObject({ ok: true });
    expect(await md.upload({ title: "j", filename: "j.jpg", data: new Uint8Array([0xff, 0xd8, 0xff, 0xe0]) })).toMatchObject({ ok: true });
    expect((await md.library()).map((v) => v.title).sort()).toEqual(["Cell", "j", "m", "v"]);
    expect((await md.library("cel")).map((v) => v.title)).toEqual(["Cell"]);
  });

  it("is placed in lessons in order; Students see only what is in a Published Lesson of a Published Subject", async () => {
    const { c, s, m, l, md } = await setup();
    const a = (await md.upload({ title: "A", filename: "a.png", data: PNG }) as { ok: true; id: string }).id;
    const b = (await md.upload({ title: "B", filename: "b.png", data: PNG }) as { ok: true; id: string }).id;
    const lesson = (await l.add(m.id, { title: "L", body: "" }))!;
    await md.place(lesson.id, a);
    await md.place(lesson.id, b);
    await md.move(lesson.id, b, "up");
    expect((await md.placed(lesson.id)).map((v) => v.title)).toEqual(["B", "A"]);
    expect(await md.forStudent(a)).toBeUndefined();
    await c.publish(s.id);
    expect(await md.forStudent(a)).toBeUndefined(); // lesson still Draft
    await l.publish(lesson.id);
    expect((await md.forStudent(a))?.title).toBe("A");
    expect((await md.forSubject(s.id)).map((v) => v.title)).toEqual(["B", "A"]);
    await md.unplace(lesson.id, a);
    expect(await md.forStudent(a)).toBeUndefined();
    expect((await md.library()).find((v) => v.id === b)?.usedIn).toEqual(["L"]);
  });

  it("makes links that stop working after 15 minutes", async () => {
    let t = 1_000_000;
    const { md } = await setup(() => t);
    const id = (await md.upload({ title: "A", filename: "a.png", data: PNG }) as { ok: true; id: string }).id;
    const link = await md.link(id);
    expect(await md.open(link.id, link.token)).toMatchObject({ contentType: "image/png" });
    t += 14 * 60_000;
    expect(await md.open(link.id, link.token)).toBeDefined();
    t += 2 * 60_000;
    expect(await md.open(link.id, link.token)).toBeUndefined();
    expect(await md.open(link.id, link.token + "x")).toBeUndefined();
    expect(await md.open(id.replace(/^./, "0"), link.token)).toBeUndefined();
  });
});
