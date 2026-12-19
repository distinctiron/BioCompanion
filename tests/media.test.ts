import { describe, expect, it } from "vitest";
import { openCheckDatabase } from "@/db/database";
import { migrate } from "@/db/migrate";
import { catalog } from "@/catalog";
import { lessons } from "@/lessons";
import { media, MAX_BYTES } from "@/media";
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

describe("uploading straight to the media store", () => {
  it("refuses a file over 200 MB, of another type or without a title before anything is sent", async () => {
    const { md } = await setup();
    expect(await md.startUpload({ title: "Big", filename: "big.mp4", size: MAX_BYTES + 1 })).toEqual({ ok: false, problem: "size" });
    expect(await md.startUpload({ title: "x", filename: "x.svg", size: 10 })).toEqual({ ok: false, problem: "type" });
    expect(await md.startUpload({ title: " ", filename: "x.png", size: 10 })).toEqual({ ok: false, problem: "title" });
    expect(await md.startUpload({ title: "Ok", filename: "ok.mp4", size: MAX_BYTES })).toMatchObject({ ok: true });
  });

  it("records the file once it is in the store and its contents are what its name says", async () => {
    const { md } = await setup();
    const started = await md.startUpload({ title: "Cell", filename: "cell.PNG", size: PNG.length });
    if (!started.ok) throw new Error("refused");
    expect(started.target).toEqual({ via: "app" });
    expect(started.contentType).toBe("image/png");
    expect(await md.finishUpload(started.ticket)).toEqual({ ok: false, problem: "file" }); // nothing sent yet
    expect(await md.receive(started.ticket, PNG)).toBe(true);
    const done = await md.finishUpload(started.ticket);
    expect(done).toMatchObject({ ok: true });
    expect((await md.library()).map((v) => [v.title, v.size])).toEqual([["Cell", PNG.length]]);
    expect(await md.finishUpload(started.ticket)).toMatchObject({ ok: true }); // finishing twice records it once
    expect(await md.library()).toHaveLength(1);
  });

  it("refuses and removes a file whose contents are HTML or SVG, or that came out over 200 MB", async () => {
    const { db } = await setup();
    const files = new Map<string, Uint8Array>();
    let reportedSize: number | undefined;
    const store = {
      async uploadTarget() { return { via: "app" as const }; },
      async put(key: string, data: Uint8Array) { files.set(key, data); return { key }; },
      async head(key: string, n: number) { const f = files.get(key); return f && { size: reportedSize ?? f.length, start: f.subarray(0, n) }; },
      async read(key: string) { return files.get(key); },
      async remove(key: string) { files.delete(key); },
    };
    const md = media(db, store, "secret");
    const html = await md.startUpload({ title: "x", filename: "x.png", size: 100 });
    if (!html.ok) throw new Error("refused");
    await md.receive(html.ticket, text("<svg xmlns='http://www.w3.org/2000/svg'/>"));
    expect(await md.finishUpload(html.ticket)).toEqual({ ok: false, problem: "contents" });
    expect(files.size).toBe(0);
    const big = await md.startUpload({ title: "y", filename: "y.png", size: 30 });
    if (!big.ok) throw new Error("refused");
    await md.receive(big.ticket, PNG);
    reportedSize = MAX_BYTES + 1;
    expect(await md.finishUpload(big.ticket)).toEqual({ ok: false, problem: "size" });
    expect(files.size).toBe(0);
    expect(await md.library()).toEqual([]);
  });

  it("takes only tickets it issued, and not after they run out", async () => {
    let t = 1_000_000;
    const { md } = await setup(() => t);
    const started = await md.startUpload({ title: "Cell", filename: "cell.png", size: PNG.length });
    if (!started.ok) throw new Error("refused");
    expect(await md.receive(started.ticket + "x", PNG)).toBe(false);
    expect(await md.receive(started.ticket, new Uint8Array(PNG.length + 1).fill(0x89))).toBe(false); // more than announced
    t += 2 * 60 * 60_000;
    expect(await md.receive(started.ticket, PNG)).toBe(false);
    expect(await md.finishUpload(started.ticket)).toEqual({ ok: false, problem: "file" });
  });
});

describe("check mode's seeded Visualization", () => {
  it("has the same id on every start, so its pages have fixed addresses on every server instance", async () => {
    const { seedMedia } = await import("@/check/seed-media");
    const ids = [];
    for (let i = 0; i < 2; i++) {
      const db = await openCheckDatabase();
      const store = outsideServices(readSettings({ FACTORY_CHECK: "1" })).media;
      await seedMedia(db, store, "secret");
      const md = media(db, store, "secret");
      const [viz] = await md.library();
      expect(viz.title).toBe("Particles crossing a membrane");
      expect(viz.usedIn).toEqual(["Diffusion"]);
      ids.push(viz.id);
    }
    expect(ids[1]).toBe(ids[0]);
    expect(ids[0]).toMatch(/^00000000-0000-4000-8000-/);
  });
});

describe("deleting a Visualization from the library", () => {
  it("first says which Lessons use it, with their Subject and Module", async () => {
    const { m, l, md } = await setup();
    const a = (await md.upload({ title: "A", filename: "a.png", data: PNG }) as { ok: true; id: string }).id;
    const first = (await l.add(m.id, { title: "Bilayer", body: "" }))!;
    const second = (await l.add(m.id, { title: "Diffusion", body: "" }))!;
    await md.place(second.id, a);
    await md.place(first.id, a);
    expect(await md.usage(a)).toEqual([
      { lessonId: first.id, lesson: "Bilayer", lessonNumber: 1, subject: "Cells", module: "Membranes", moduleNumber: 1 },
      { lessonId: second.id, lesson: "Diffusion", lessonNumber: 2, subject: "Cells", module: "Membranes", moduleNumber: 1 },
    ]);
    expect(await md.usage("not-an-id")).toEqual([]);
  });

  it("removes it from every Lesson, deletes the file and writes an audit entry with the item and time", async () => {
    const { db, c, s, m, l } = await setup();
    const files = new Map<string, Uint8Array>();
    const store = {
      async uploadTarget() { return { via: "app" as const }; },
      async put(key: string, data: Uint8Array) { files.set(key, data); return { key }; },
      async head(key: string, n: number) { const f = files.get(key); return f && { size: f.length, start: f.subarray(0, n) }; },
      async read(key: string) { return files.get(key); },
      async remove(key: string) { files.delete(key); },
    };
    const md = media(db, store, "secret");
    const a = (await md.upload({ title: "Cell picture", filename: "a.png", data: PNG }) as { ok: true; id: string }).id;
    const keep = (await md.upload({ title: "Keep", filename: "k.png", data: PNG }) as { ok: true; id: string }).id;
    const lesson = (await l.add(m.id, { title: "L", body: "" }))!;
    await md.place(lesson.id, a);
    await md.place(lesson.id, keep);
    await c.publish(s.id);
    await l.publish(lesson.id);
    const link = await md.link(a);
    expect(await md.forStudent(a)).toBeDefined();

    expect(await md.remove(a)).toMatchObject({ title: "Cell picture" });
    expect(await md.forStudent(a)).toBeUndefined();
    expect((await md.forLesson(lesson.id)).map((v) => v.title)).toEqual(["Keep"]);
    expect((await md.forSubject(s.id)).map((v) => v.title)).toEqual(["Keep"]);
    expect(await md.open(a, link.token)).toBeUndefined();
    expect((await md.library()).map((v) => v.title)).toEqual(["Keep"]);
    expect(files.size).toBe(1);
    const entry = (await c.auditLog()).find((e) => e.action === "delete");
    expect(entry).toMatchObject({ item: "Visualization: Cell picture", action: "delete" });
    expect(new Date(entry!.at).getTime()).toBeGreaterThan(Date.now() - 60_000);

    expect(await md.remove(a)).toBeUndefined(); // already gone: nothing more is written
    expect((await c.auditLog()).filter((e) => e.action === "delete")).toHaveLength(1);
  });
});
