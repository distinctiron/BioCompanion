import { newId, type Database } from "./db/database";

export type Lesson = { id: string; module_id: string; title: string; body: string; position: number; status: "draft" | "published" };
/** What a Student reads: the text as last published. */
export type PublishedLesson = { id: string; module_id: string; subject_id: string; title: string; body: string };
/** One block of Lesson text: an optional heading and a paragraph. Always plain text, never HTML. */
export type TextBlock = { heading?: string; text: string };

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
  const cols = "id, module_id, title, body, position, status";
  return {
    isId: (id: string) => ID.test(id),
    input(p: { title: unknown; body: unknown }) {
      const title = typeof p.title === "string" ? p.title.trim() : "";
      return title ? { title, body: typeof p.body === "string" ? p.body : "" } : undefined;
    },
    async add(moduleId: string, p: { title: string; body: string }): Promise<Lesson> {
      return (
        await db.query<Lesson>(
          `INSERT INTO lessons (id, module_id, title, body, position)
           VALUES ($1, $2, $3, $4, COALESCE((SELECT max(position) + 1 FROM lessons WHERE module_id = $2), 1)) RETURNING ${cols}`,
          [newId(), moduleId, p.title.trim(), p.body],
        )
      )[0];
    },
    /** Saves the working copy; Students keep reading the Published text until Publish is pressed again. */
    async save(id: string, p: { title: string; body: string }) {
      await db.query("UPDATE lessons SET title = $2, body = $3 WHERE id = $1", [id, p.title.trim(), p.body]);
    },
    async publish(id: string): Promise<Lesson | undefined> {
      return (await db.query<Lesson>(`UPDATE lessons SET status = 'published', published_title = title, published_body = body WHERE id = $1 RETURNING ${cols}`, [id]))[0];
    },
    /** The Teacher's view of one Lesson, Draft or not. */
    async get(id: string): Promise<Lesson | undefined> {
      return ID.test(id) ? (await db.query<Lesson>(`SELECT ${cols} FROM lessons WHERE id = $1`, [id]))[0] : undefined;
    },
    /** The Lessons of every Module of a Subject, in order: Teacher's view. */
    async ofSubject(subjectId: string): Promise<Lesson[]> {
      return db.query<Lesson>(
        `SELECT l.id, l.module_id, l.title, l.body, l.position, l.status FROM lessons l JOIN modules m ON m.id = l.module_id WHERE m.subject_id = $1 ORDER BY m.position, l.position`,
        [subjectId],
      );
    },
    /** The Published Lessons of a Subject as Students see them (Published text, in order). */
    async publishedOfSubject(subjectId: string): Promise<PublishedLesson[]> {
      return db.query<PublishedLesson>(
        `SELECT l.id, l.module_id, m.subject_id, l.published_title AS title, l.published_body AS body
         FROM lessons l JOIN modules m ON m.id = l.module_id WHERE m.subject_id = $1 AND l.status = 'published' ORDER BY m.position, l.position`,
        [subjectId],
      );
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
}
