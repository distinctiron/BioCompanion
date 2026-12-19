import { newId, type Database } from "./db/database";
import { sealSigned, openSigned } from "./signed";
import type { MediaStore } from "./services";

export type Kind = "model" | "image" | "video";
export type Visualization = { id: string; title: string; kind: Kind; content_type: string; size: number };
export type LibraryEntry = Visualization & { usedIn: string[] };

export const MAX_BYTES = 200 * 1024 * 1024;
/** How long a media link works. */
export const LINK_LIFETIME_MS = 15 * 60_000;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const TYPES: Record<string, { kind: Kind; contentType: string; is: (d: Uint8Array) => boolean }> = {
  glb: { kind: "model", contentType: "model/gltf-binary", is: (d) => startsWith(d, [0x67, 0x6c, 0x54, 0x46]) },
  png: { kind: "image", contentType: "image/png", is: (d) => startsWith(d, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) },
  jpg: { kind: "image", contentType: "image/jpeg", is: (d) => startsWith(d, [0xff, 0xd8, 0xff]) },
  jpeg: { kind: "image", contentType: "image/jpeg", is: (d) => startsWith(d, [0xff, 0xd8, 0xff]) },
  mp4: { kind: "video", contentType: "video/mp4", is: (d) => d.length > 8 && startsWith(d.subarray(4), [0x66, 0x74, 0x79, 0x70]) },
};
function startsWith(d: Uint8Array, magic: number[]) {
  return d.length >= magic.length && magic.every((b, i) => d[i] === b);
}

export type UploadResult = { ok: true; id: string } | { ok: false; problem: "title" | "type" | "contents" | "size" };

/**
 * The shared Visualization library: what the Teacher uploads (checked by contents, not by name),
 * where each is placed in Lessons, what Students may see, and links that stop working after 15 minutes.
 * The files themselves are in the MediaStore.
 */
export function media(db: Database, store: MediaStore, secret: string, now: () => number = () => Date.now()) {
  const cols = "v.id, v.title, v.kind, v.content_type, v.size::int AS size";
  const api = {
    isId: (id: string) => ID.test(id),
    async upload(p: { title: string; filename: string; data: Uint8Array }): Promise<UploadResult> {
      const title = p.title.trim();
      if (!title) return { ok: false, problem: "title" };
      const t = TYPES[(p.filename.split(".").pop() ?? "").toLowerCase()];
      if (!t) return { ok: false, problem: "type" };
      if (p.data.length > MAX_BYTES) return { ok: false, problem: "size" };
      if (!t.is(p.data)) return { ok: false, problem: "contents" };
      const id = newId();
      const { key } = await store.put(`visualizations/${id}`, p.data, t.contentType);
      await db.query("INSERT INTO visualizations (id, title, kind, content_type, storage_key, size) VALUES ($1, $2, $3, $4, $5, $6)", [id, title, t.kind, t.contentType, key, p.data.length]);
      return { ok: true, id };
    },
    /** Every Visualization, newest first, with the Lessons it is placed in; search matches the title. */
    async library(search = ""): Promise<LibraryEntry[]> {
      const rows = await db.query<Visualization>(
        `SELECT ${cols} FROM visualizations v WHERE v.title ILIKE $1 ORDER BY v.created_at DESC, v.title`,
        [`%${search.replace(/[\\%_]/g, "\\$&")}%`],
      );
      const used = await db.query<{ visualization_id: string; title: string }>(
        "SELECT lv.visualization_id, l.title FROM lesson_visualizations lv JOIN lessons l ON l.id = lv.lesson_id ORDER BY l.title",
      );
      return rows.map((r) => ({ ...r, usedIn: used.filter((u) => u.visualization_id === r.id).map((u) => u.title) }));
    },
    async place(lessonId: string, vizId: string): Promise<boolean> {
      if (!ID.test(lessonId) || !ID.test(vizId)) return false;
      const rows = await db.query(
        `INSERT INTO lesson_visualizations (lesson_id, visualization_id, position)
         SELECT l.id, v.id, COALESCE((SELECT max(position) + 1 FROM lesson_visualizations WHERE lesson_id = l.id), 1)
         FROM lessons l, visualizations v WHERE l.id = $1 AND v.id = $2
         ON CONFLICT DO NOTHING RETURNING lesson_id`,
        [lessonId, vizId],
      );
      return rows.length > 0;
    },
    async unplace(lessonId: string, vizId: string) {
      if (!ID.test(lessonId) || !ID.test(vizId)) return;
      await db.query("DELETE FROM lesson_visualizations WHERE lesson_id = $1 AND visualization_id = $2", [lessonId, vizId]);
    },
    /** Swaps with the neighbour, so the order chosen is kept. */
    async move(lessonId: string, vizId: string, dir: "up" | "down") {
      const list = await api.placed(lessonId);
      const i = list.findIndex((v) => v.id === vizId);
      const j = dir === "up" ? i - 1 : i + 1;
      if (i < 0 || j < 0 || j >= list.length) return;
      const order = list.map((v) => v.id);
      [order[i], order[j]] = [order[j], order[i]];
      for (const [n, id] of order.entries()) {
        await db.query("UPDATE lesson_visualizations SET position = $3 WHERE lesson_id = $1 AND visualization_id = $2", [lessonId, id, n + 1]);
      }
    },
    /** The Visualizations placed in a Lesson, in order (Teacher's view). */
    async placed(lessonId: string): Promise<Visualization[]> {
      if (!ID.test(lessonId)) return [];
      return db.query<Visualization>(
        `SELECT ${cols} FROM lesson_visualizations lv JOIN visualizations v ON v.id = lv.visualization_id WHERE lv.lesson_id = $1 ORDER BY lv.position`,
        [lessonId],
      );
    },
    /** Placed Visualizations of Published Lessons of a Published Subject, in order. */
    async forLesson(lessonId: string): Promise<Visualization[]> {
      if (!ID.test(lessonId)) return [];
      return db.query<Visualization>(
        `SELECT ${cols} FROM lesson_visualizations lv JOIN visualizations v ON v.id = lv.visualization_id
         JOIN lessons l ON l.id = lv.lesson_id JOIN modules m ON m.id = l.module_id JOIN subjects s ON s.id = m.subject_id
         WHERE lv.lesson_id = $1 AND l.status = 'published' AND s.status = 'published' ORDER BY lv.position`,
        [lessonId],
      );
    },
    /** SubjectDetail: the Visualizations in the Subject's Published Lessons (once each), by Module and Lesson order. */
    async forSubject(subjectId: string): Promise<Visualization[]> {
      if (!ID.test(subjectId)) return [];
      return db.query<Visualization>(
        `SELECT ${cols}
         FROM lesson_visualizations lv JOIN visualizations v ON v.id = lv.visualization_id
         JOIN lessons l ON l.id = lv.lesson_id JOIN modules m ON m.id = l.module_id JOIN subjects s ON s.id = m.subject_id
         WHERE m.subject_id = $1 AND l.status = 'published' AND s.status = 'published'
         GROUP BY v.id ORDER BY min(m.position * 10000 + l.position * 100 + lv.position)`,
        [subjectId],
      );
    },
    /** Teacher's view: the placed Visualizations of every Lesson of a Subject, by Lesson id, in order. */
    async placedForSubject(subjectId: string): Promise<Map<string, Visualization[]>> {
      const out = new Map<string, Visualization[]>();
      if (!ID.test(subjectId)) return out;
      const rows = await db.query<Visualization & { lesson_id: string }>(
        `SELECT ${cols}, lv.lesson_id FROM lesson_visualizations lv JOIN visualizations v ON v.id = lv.visualization_id
         JOIN lessons l ON l.id = lv.lesson_id JOIN modules m ON m.id = l.module_id
         WHERE m.subject_id = $1 ORDER BY lv.position`,
        [subjectId],
      );
      for (const { lesson_id, ...v } of rows) out.set(lesson_id, [...(out.get(lesson_id) ?? []), v]);
      return out;
    },
    /** One Visualization for a Student: only when it is in a Published Lesson of a Published Subject. */
    async forStudent(id: string): Promise<(Visualization & { subject_id: string }) | undefined> {
      if (!ID.test(id)) return undefined;
      return (
        await db.query<Visualization & { subject_id: string }>(
          `SELECT ${cols}, m.subject_id FROM lesson_visualizations lv JOIN visualizations v ON v.id = lv.visualization_id
           JOIN lessons l ON l.id = lv.lesson_id JOIN modules m ON m.id = l.module_id JOIN subjects s ON s.id = m.subject_id
           WHERE v.id = $1 AND l.status = 'published' AND s.status = 'published' LIMIT 1`,
          [id],
        )
      )[0];
    },
    async get(id: string): Promise<Visualization | undefined> {
      return ID.test(id) ? (await db.query<Visualization>(`SELECT ${cols} FROM visualizations v WHERE v.id = $1`, [id]))[0] : undefined;
    },
    /** A link that works for 15 minutes: the path and the token that proves it was issued by the app. */
    async link(id: string) {
      const token = sealSigned({ exp: Math.floor((now() + LINK_LIFETIME_MS) / 1000), id }, secret);
      return { id, token, url: `/media/${id}?t=${token}` };
    },
    /** The file, when the token was issued for this id by this app and has not run out. */
    async open(id: string, token: string | undefined): Promise<{ data: Uint8Array; contentType: string } | undefined> {
      const payload = openSigned(token, secret, now());
      if (!payload || payload.id !== id || !ID.test(id)) return undefined;
      const row = (await db.query<{ storage_key: string; content_type: string }>("SELECT storage_key, content_type FROM visualizations WHERE id = $1", [id]))[0];
      const data = row && (await store.read(row.storage_key));
      return row && data ? { data, contentType: row.content_type } : undefined;
    },
  };
  return api;
}
