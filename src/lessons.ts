import { newId, type Database } from "./db/database";
import { catalog, type Module, type Subject } from "./catalog";
import { exercises } from "./exercises";

export type Lesson = { id: string; module_id: string; title: string; body: string; position: number; status: "draft" | "published"; drafted_by_assistant: boolean; drafted_from_count: number | null; drafted_from_theme: string | null };
/** What a Student reads: the text as last published. */
export type PublishedLesson = { id: string; module_id: string; subject_id: string; title: string; body: string };
/** One block of Lesson text: an optional heading and a paragraph. Always plain text, never HTML. */
export type TextBlock = { heading?: string; text: string };
/** A Module as a Student sees it on SubjectDetail: its Published Lessons, each Done once opened. */
export type StudentModule = Module & { lessons: { id: string; title: string; done: boolean }[] };

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Text blocks from what the Teacher typed: blocks are separated by a blank line, and a block
 * whose first line starts with "## " has that line as its heading. The result is rendered as
 * plain text, so Lesson text allows no raw HTML.
 */
export function textBlocks(body: string): TextBlock[] {
  return body
    .split(/\r?\n\s*\r?\n/)
    .map((b) => b.trim())
    .filter(Boolean)
    .map((b) => {
      const m = /^##\s+(.+?)\s*(?:\r?\n([\s\S]*))?$/.exec(b);
      return m ? { heading: m[1], text: (m[2] ?? "").trim() } : { text: b };
    });
}

/** Lessons inside Modules: the Teacher's Draft and Published copies, and what a Student has opened. */
export function lessons(db: Database) {
  const cols = "id, module_id, title, body, position, status, drafted_by_assistant, drafted_from_count, drafted_from_theme";
  const audit = (l: Lesson, action: "lesson-unpublish" | "lesson-delete") =>
    db.query("INSERT INTO audit_log (id, item, subject_id, action) SELECT $1, $2, subject_id, $3 FROM modules WHERE id = $4", [newId(), l.title, action, l.module_id]);
  const api = {
    isId: (id: string) => ID.test(id),
    input(p: { title: unknown; body: unknown }) {
      const title = typeof p.title === "string" ? p.title.trim() : "";
      return title ? { title, body: typeof p.body === "string" ? p.body : "" } : undefined;
    },
    /** Adds a Draft Lesson at the end of the Module; undefined when there is no such Module. */
    async add(moduleId: string, p: { title: string; body: string }, opts: { draftedByAssistant?: boolean; from?: { count: number; theme: string } } = {}): Promise<Lesson | undefined> {
      if (!ID.test(moduleId)) return undefined;
      return (
        await db.query<Lesson>(
          `INSERT INTO lessons (id, module_id, title, body, position, drafted_by_assistant, drafted_from_count, drafted_from_theme)
           SELECT $1, m.id, $3, $4, COALESCE((SELECT max(position) + 1 FROM lessons WHERE module_id = m.id), 1), $5, $6, $7
           FROM modules m WHERE m.id = $2 RETURNING ${cols}`,
          [newId(), moduleId, p.title.trim(), p.body, opts.draftedByAssistant === true, opts.from?.count ?? null, opts.from?.theme ?? null],
        )
      )[0];
    },
    /** Moves a Draft Lesson, with its Exercises, to another Module of the same Subject; false when it cannot. */
    async move(id: string, moduleId: string): Promise<boolean> {
      if (!ID.test(id) || !ID.test(moduleId)) return false;
      const moved = await db.query<{ id: string }>(
        `UPDATE lessons SET module_id = $2, position = COALESCE((SELECT max(position) + 1 FROM lessons WHERE module_id = $2), 1)
         WHERE id = $1 AND status = 'draft' AND module_id <> $2
           AND (SELECT subject_id FROM modules WHERE id = lessons.module_id) = (SELECT subject_id FROM modules WHERE id = $2) RETURNING id`,
        [id, moduleId],
      );
      if (moved.length) await db.query("UPDATE exercises SET module_id = $2 WHERE lesson_id = $1", [id, moduleId]);
      return moved.length > 0;
    },
    /** Discards a Draft Lesson with its Exercises (a Published Lesson is not discarded); false when there is none. */
    async discard(id: string): Promise<boolean> {
      if (!ID.test(id)) return false;
      return (await db.query("DELETE FROM lessons WHERE id = $1 AND status = 'draft' RETURNING id", [id])).length > 0;
    },
    /** The Module of the first Published Lesson of the Subject whose Published title is one of `titles`. */
    async moduleOfPublished(subjectId: string, titles: string[]): Promise<string | undefined> {
      if (!ID.test(subjectId) || titles.length === 0) return undefined;
      return (
        await db.query<{ module_id: string }>(
          `SELECT l.module_id FROM lessons l JOIN modules m ON m.id = l.module_id
           WHERE m.subject_id = $1 AND l.status = 'published' AND l.published_title = ANY($2) ORDER BY m.position, l.position LIMIT 1`,
          [subjectId, titles],
        )
      )[0]?.module_id;
    },
    /**
     * Saves the working copy, and with publish, publishes it in the same statement. Without
     * publish, Students keep reading the Published text until Publish is pressed again.
     * Undefined when there is no such Lesson.
     */
    async save(id: string, p: { title: string; body: string }, opts: { publish?: boolean } = {}): Promise<Lesson | undefined> {
      if (!ID.test(id)) return undefined;
      const publish = opts.publish
        ? ", status = 'published', published_title = $2, published_body = $3"
        : "";
      const saved = (await db.query<Lesson>(`UPDATE lessons SET title = $2, body = $3${publish} WHERE id = $1 RETURNING ${cols}`, [id, p.title.trim(), p.body]))[0];
      // A Lesson's Exercises are published with it.
      if (saved && opts.publish) await exercises(db).publishWithLesson(id);
      return saved;
    },
    async publish(id: string): Promise<Lesson | undefined> {
      const saved = (await db.query<Lesson>(`UPDATE lessons SET status = 'published', published_title = title, published_body = body WHERE id = $1 RETURNING ${cols}`, [id]))[0];
      if (saved) await exercises(db).publishWithLesson(id);
      return saved;
    },
    /**
     * Takes a Published Lesson (and so its Exercises) away from Students at once; what Students opened
     * and answered in it is kept and counts again on republish. Audited when it changed anything.
     */
    async unpublish(id: string): Promise<Lesson | undefined> {
      const l = await api.get(id);
      if (!l || l.status !== "published") return l;
      await db.query("UPDATE lessons SET status = 'draft' WHERE id = $1", [id]);
      await audit(l, "lesson-unpublish");
      return { ...l, status: "draft" };
    },
    /** Deletes a Lesson with its Exercises and Students' progress on them. Audited. False when there was none. */
    async remove(id: string): Promise<boolean> {
      const l = await api.get(id);
      if (!l) return false;
      await db.query("DELETE FROM lessons WHERE id = $1", [id]);
      await audit(l, "lesson-delete");
      return true;
    },
    /** The Teacher's view of one Lesson, Draft or not. */
    async get(id: string): Promise<Lesson | undefined> {
      return ID.test(id) ? (await db.query<Lesson>(`SELECT ${cols} FROM lessons WHERE id = $1`, [id]))[0] : undefined;
    },
    /** The Lessons of a Subject grouped under each Module id, in order: Teacher's view. */
    async byModule(subjectId: string): Promise<Map<string, Lesson[]>> {
      const rows = ID.test(subjectId)
        ? await db.query<Lesson>(
            `SELECT l.id, l.module_id, l.title, l.body, l.position, l.status, l.drafted_by_assistant, l.drafted_from_count, l.drafted_from_theme FROM lessons l JOIN modules m ON m.id = l.module_id WHERE m.subject_id = $1 ORDER BY m.position, l.position`,
            [subjectId],
          )
        : [];
      return group(rows);
    },
    /** A Published Lesson of a Published Subject; a Draft (or one of a Draft Subject) is not found. */
    async publishedLesson(id: string): Promise<PublishedLesson | undefined> {
      if (!ID.test(id)) return undefined;
      return (
        await db.query<PublishedLesson>(
          `SELECT l.id, l.module_id, m.subject_id, l.published_title AS title, l.published_body AS body
           FROM lessons l JOIN modules m ON m.id = l.module_id JOIN subjects s ON s.id = m.subject_id
           WHERE l.id = $1 AND l.status = 'published' AND s.status = 'published'`,
          [id],
        )
      )[0];
    },
    /**
     * SubjectDetail for one Student: a Published Subject with its Modules in order, each with its
     * Published Lessons (Published titles) and whether the Student has opened them (Done).
     * Undefined for a Draft or unknown Subject.
     */
    async subjectForStudent(personId: string, subjectId: string): Promise<{ subject: Subject; modules: StudentModule[] } | undefined> {
      const c = catalog(db);
      const subject = await c.publishedSubject(subjectId);
      if (!subject) return undefined;
      const modules = await c.modules(subjectId);
      const published = group(
        await db.query<PublishedLesson>(
          `SELECT l.id, l.module_id, m.subject_id, l.published_title AS title, l.published_body AS body
           FROM lessons l JOIN modules m ON m.id = l.module_id WHERE m.subject_id = $1 AND l.status = 'published' ORDER BY m.position, l.position`,
          [subjectId],
        ),
      );
      const opened = await api.openedBy(personId, subjectId);
      return {
        subject,
        modules: modules.map((m) => ({ ...m, lessons: (published.get(m.id) ?? []).map((l) => ({ id: l.id, title: l.title, done: opened.has(l.id) })) })),
      };
    },
    /**
     * A Student opens a Lesson from its Subject: it opens only when it is a Published Lesson of
     * that Published Subject (a Draft is not found, preview or not), and opening it counts it as opened.
     */
    async openForStudent(personId: string, subjectId: string, lessonId: string): Promise<{ subject: Subject; lesson: PublishedLesson } | undefined> {
      const lesson = await api.publishedLesson(lessonId);
      if (!lesson || lesson.subject_id !== subjectId) return undefined;
      const subject = await catalog(db).publishedSubject(subjectId);
      if (!subject) return undefined;
      await api.markOpened(personId, lesson.id);
      return { subject, lesson };
    },
    /**
     * The Teacher's Preview of a Lesson of a Subject: the working copy, Draft or not, as a Student
     * would read it. Nothing is marked opened and its status does not change.
     */
    async preview(subjectId: string, lessonId: string): Promise<{ subject: Subject; lesson: PublishedLesson } | undefined> {
      const l = await api.get(lessonId);
      if (!l) return undefined;
      const m = (await db.query<{ subject_id: string }>("SELECT subject_id FROM modules WHERE id = $1", [l.module_id]))[0];
      if (!m || m.subject_id !== subjectId) return undefined;
      const subject = await catalog(db).subject(subjectId);
      return subject && { subject, lesson: { id: l.id, module_id: l.module_id, subject_id: subjectId, title: l.title, body: l.body } };
    },
    /** Published Lessons' titles as published, in order. */
    async publishedTitles(): Promise<{ id: string; module_id: string; title: string }[]> {
      return db.query<{ id: string; module_id: string; title: string }>("SELECT id, module_id, published_title AS title FROM lessons WHERE status = 'published' ORDER BY position");
    },
    /** Which Students have opened which Lessons within the window (ids for counting only). */
    async openedByStudents(window: { since?: Date; until?: Date } = {}): Promise<{ lesson_id: string; person_id: string }[]> {
      return db.query<{ lesson_id: string; person_id: string }>(
        `SELECT o.lesson_id, o.person_id FROM lesson_opens o JOIN people p ON p.id = o.person_id AND p.role = 'Student'
         WHERE ($1::timestamptz IS NULL OR o.at >= $1) AND ($2::timestamptz IS NULL OR o.at < $2)`,
        [window.since?.toISOString() ?? null, window.until?.toISOString() ?? null],
      );
    },
    async markOpened(personId: string, lessonId: string) {
      await db.query("INSERT INTO lesson_opens (person_id, lesson_id) VALUES ($1, $2) ON CONFLICT DO NOTHING", [personId, lessonId]);
    },
    async openedBy(personId: string, subjectId: string): Promise<Set<string>> {
      const rows = await db.query<{ lesson_id: string }>(
        "SELECT o.lesson_id FROM lesson_opens o JOIN lessons l ON l.id = o.lesson_id JOIN modules m ON m.id = l.module_id WHERE o.person_id = $1 AND m.subject_id = $2",
        [personId, subjectId],
      );
      return new Set(rows.map((r) => r.lesson_id));
    },
  };
  return api;
}

function group<T extends { module_id: string }>(rows: T[]): Map<string, T[]> {
  const out = new Map<string, T[]>();
  for (const r of rows) out.set(r.module_id, [...(out.get(r.module_id) ?? []), r]);
  return out;
}
