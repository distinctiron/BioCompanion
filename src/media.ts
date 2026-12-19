import { newId, type Database } from "./db/database";
import { sealSigned, openSigned } from "./signed";
import type { MediaStore, UploadTarget } from "./services";

export type Kind = "model" | "image" | "video";
export type Visualization = { id: string; title: string; kind: Kind; content_type: string; size: number };
export type LibraryEntry = Visualization & { usedIn: string[] };
/** A Lesson a Visualization is placed in, with where that Lesson sits in the Catalog. */
export type Usage = { lessonId: string; lesson: string; lessonNumber: number; subject: string; module: string; moduleNumber: number };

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

export type UploadResult = { ok: true; id: string } | { ok: false; problem: "title" | "type" | "contents" | "size" | "file" };
/** What the browser needs to send a file: where, as what, and the ticket that names it when it is done. */
export type StartedUpload = { ok: true; ticket: string; pathname: string; contentType: string; target: UploadTarget };
export type StartResult = StartedUpload | { ok: false; problem: "title" | "type" | "size" };
/** How long the browser has to send a file once the app let it. */
const TICKET_LIFETIME_MS = 60 * 60_000;
type Ticket = { id: string; key: string; title: string; ext: string; size: number };

/**
 * The shared Visualization library: what the Teacher uploads (checked by contents, not by name),
 * where each is placed in Lessons, what Students may see, and links that stop working after 15 minutes.
 * The files themselves are in the MediaStore. A file goes there from the browser directly
 * (startUpload, then the browser sends it, then finishUpload checks what arrived), so its size
 * is not bound by what a request to the app may carry.
 */
/** One Visualization for a Student, needing only the database: only when it is in a Published Lesson of a Published Subject. */
export async function visualizationForStudent(db: Database, id: string): Promise<(Visualization & { subject_id: string }) | undefined> {
  if (!ID.test(id)) return undefined;
  return (
    await db.query<Visualization & { subject_id: string }>(
      `SELECT v.id, v.title, v.kind, v.content_type, v.size::int AS size, m.subject_id FROM lesson_visualizations lv JOIN visualizations v ON v.id = lv.visualization_id
       JOIN lessons l ON l.id = lv.lesson_id JOIN modules m ON m.id = l.module_id JOIN subjects s ON s.id = m.subject_id
       WHERE v.id = $1 AND l.status = 'published' AND s.status = 'published' LIMIT 1`,
      [id],
    )
  )[0];
}

export function media(db: Database, store: MediaStore, secret: string, now: () => number = () => Date.now()) {
  const cols = "v.id, v.title, v.kind, v.content_type, v.size::int AS size";
  const openTicket = (ticket: string): Ticket | undefined => {
    const p = openSigned(ticket, secret, now());
    if (p?.use !== "upload" || typeof p.id !== "string" || typeof p.key !== "string" || typeof p.ext !== "string" || !TYPES[p.ext]) return undefined;
    return p as unknown as Ticket;
  };
  const api = {
    isId: (id: string) => ID.test(id),
    /** Lets the browser send a file of `size` bytes named `filename`, or says why not. */
    async startUpload(p: { title: string; filename: string; size: number }): Promise<StartResult> {
      const title = p.title.trim();
      if (!title) return { ok: false, problem: "title" };
      const ext = (p.filename.split(".").pop() ?? "").toLowerCase();
      const t = TYPES[ext];
      if (!t || !p.filename.includes(".")) return { ok: false, problem: "type" };
      if (!(p.size <= MAX_BYTES)) return { ok: false, problem: "size" };
      const id = newId();
      const key = `visualizations/${id}.${ext}`;
      const exp = now() + TICKET_LIFETIME_MS;
      const target = await store.uploadTarget(key, t.contentType, Math.min(Math.max(p.size, 1), MAX_BYTES), exp);
      const ticket = sealSigned({ use: "upload", exp: Math.floor(exp / 1000), id, key, title, ext, size: p.size }, secret);
      return { ok: true, ticket, pathname: key, contentType: t.contentType, target };
    },
    /** The stand-in's receiving end: takes the file for a ticket, when the store asks for files through the app. */
    async receive(ticket: string, data: Uint8Array): Promise<boolean> {
      const tk = openTicket(ticket);
      if (!tk || data.length > tk.size || data.length > MAX_BYTES) return false;
      const contentType = TYPES[tk.ext].contentType;
      if ((await store.uploadTarget(tk.key, contentType, MAX_BYTES)).via !== "app") return false;
      await store.put(tk.key, data, contentType);
      return true;
    },
    /** Records the file a ticket names once it is in the store, if it is no larger than 200 MB and its contents match its name; else removes it. */
    async finishUpload(ticket: string): Promise<UploadResult> {
      const tk = openTicket(ticket);
      if (!tk) return { ok: false, problem: "file" };
      if ((await db.query("SELECT 1 FROM visualizations WHERE id = $1", [tk.id])).length) return { ok: true, id: tk.id };
      const t = TYPES[tk.ext];
      const stored = await store.head(tk.key, 16);
      if (!stored) return { ok: false, problem: "file" };
      const problem = stored.size > MAX_BYTES ? "size" : !t.is(stored.start) ? "contents" : undefined;
      if (problem) {
        await store.remove(tk.key);
        return { ok: false, problem };
      }
      await db.query(
        "INSERT INTO visualizations (id, title, kind, content_type, storage_key, size) VALUES ($1, $2, $3, $4, $5, $6) ON CONFLICT (id) DO NOTHING",
        [tk.id, tk.title, t.kind, t.contentType, tk.key, stored.size],
      );
      return { ok: true, id: tk.id };
    },
    /** A file the server already holds (check mode's seed): started, stored and finished in one go. */
    async upload(p: { title: string; filename: string; data: Uint8Array }): Promise<UploadResult> {
      const started = await api.startUpload({ title: p.title, filename: p.filename, size: p.data.length });
      if (!started.ok) return started;
      await store.put(started.pathname, p.data, started.contentType);
      return api.finishUpload(started.ticket);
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
    forStudent: (id: string) => visualizationForStudent(db, id),
    /** The Lessons a Visualization is placed in, by Subject, Module and Lesson order, numbered as Students see them: what deleting it would change. */
    async usage(id: string): Promise<Usage[]> {
      if (!ID.test(id)) return [];
      return db.query<Usage>(
        `SELECT l.id AS "lessonId", l.title AS lesson, s.title AS subject, m.name AS module,
           (SELECT count(*)::int FROM lessons o WHERE o.module_id = l.module_id AND o.position <= l.position) AS "lessonNumber",
           (SELECT count(*)::int FROM modules o WHERE o.subject_id = m.subject_id AND o.position <= m.position) AS "moduleNumber"
         FROM lesson_visualizations lv JOIN lessons l ON l.id = lv.lesson_id JOIN modules m ON m.id = l.module_id JOIN subjects s ON s.id = m.subject_id
         WHERE lv.visualization_id = $1 ORDER BY s.title, m.position, l.position`,
        [id],
      );
    },
    /**
     * Deletes a Visualization: out of every Lesson it was placed in, out of the library, its file
     * out of the media store, and an audit entry with the item and time. Undefined when there was none.
     */
    async remove(id: string): Promise<Visualization | undefined> {
      if (!ID.test(id)) return undefined;
      const gone = (
        await db.query<Visualization & { storage_key: string }>(
          "DELETE FROM visualizations WHERE id = $1 RETURNING id, title, kind, content_type, size::int AS size, storage_key",
          [id],
        )
      )[0];
      if (!gone) return undefined;
      await db.query("INSERT INTO audit_log (id, item, action) VALUES ($1, $2, 'delete')", [newId(), `Visualization: ${gone.title}`]);
      await store.remove(gone.storage_key);
      const { storage_key: _, ...viz } = gone;
      return viz;
    },
    async get(id: string): Promise<Visualization | undefined> {
      return ID.test(id) ? (await db.query<Visualization>(`SELECT ${cols} FROM visualizations v WHERE v.id = $1`, [id]))[0] : undefined;
    },
    /** A link that works for 15 minutes: the path and the token that proves it was issued by the app. */
    async link(id: string) {
      const token = sealSigned({ use: "link", exp: Math.floor((now() + LINK_LIFETIME_MS) / 1000), id }, secret);
      return { id, token, url: `/media/${id}?t=${token}` };
    },
    /** The file, when the token was issued for this id by this app and has not run out. */
    async open(id: string, token: string | undefined): Promise<{ data: Uint8Array; contentType: string } | undefined> {
      const payload = openSigned(token, secret, now());
      if (payload?.use !== "link" || payload.id !== id || !ID.test(id)) return undefined;
      const row = (await db.query<{ storage_key: string; content_type: string }>("SELECT storage_key, content_type FROM visualizations WHERE id = $1", [id]))[0];
      const data = row && (await store.read(row.storage_key));
      return row && data ? { data, contentType: row.content_type } : undefined;
    },
  };
  return api;
}
