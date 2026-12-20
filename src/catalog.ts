import { newId, type Database } from "./db/database";

export type Subject = { id: string; title: string; level: string; status: "draft" | "published" };
export type Module = { id: string; subject_id: string; name: string; summary: string; position: number };
export type AuditEntry = { item: string; subject_id: string | null; action: string; at: string };

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

const SUBJECT = "id, title, level, status";

/**
 * The Catalog's rules: Subjects with a free-text Level and ordered Modules, Draft until the
 * Teacher publishes. Students only ever see Published Subjects. Who may call it is checked by the callers.
 */
export function catalog(db: Database) {
  const one = async (id: string, onlyPublished: boolean) => {
    if (!ID.test(id)) return undefined;
    return (await db.query<Subject>(`SELECT ${SUBJECT} FROM subjects WHERE id = $1${onlyPublished ? " AND status = 'published'" : ""}`, [id]))[0];
  };
  const audit = (s: Subject, action: "publish" | "unpublish" | "delete") =>
    db.query("INSERT INTO audit_log (id, item, subject_id, action) VALUES ($1, $2, $3, $4)", [newId(), s.title, s.id, action]);
  return {
    isId: (id: string) => ID.test(id),
    /** A Subject's title and Level from raw form values; undefined when there is no title. */
    subjectInput(p: { title: unknown; level: unknown }) {
      const title = text(p.title);
      return title ? { title, level: text(p.level) } : undefined;
    },
    /** A Module's name and summary from raw form values; undefined when there is no name. */
    moduleInput(p: { name: unknown; summary: unknown }) {
      const name = text(p.name);
      return name ? { name, summary: text(p.summary) } : undefined;
    },
    async createSubject(p: { title: string; level: string }): Promise<Subject> {
      return (await db.query<Subject>(`INSERT INTO subjects (id, title, level) VALUES ($1, $2, $3) RETURNING ${SUBJECT}`, [newId(), p.title.trim(), p.level.trim()]))[0];
    },
    async updateSubject(id: string, p: { title: string; level: string }) {
      await db.query("UPDATE subjects SET title = $2, level = $3 WHERE id = $1", [id, p.title.trim(), p.level.trim()]);
    },
    /** Every Subject, Drafts too: the Teacher's view. */
    async all(): Promise<Subject[]> {
      return db.query<Subject>(`SELECT ${SUBJECT} FROM subjects ORDER BY created_at, title`);
    },
    subject: (id: string) => one(id, false),
    publishedSubject: (id: string) => one(id, true),
    async published(): Promise<Subject[]> {
      return db.query<Subject>(`SELECT ${SUBJECT} FROM subjects WHERE status = 'published' ORDER BY created_at, title`);
    },
    /** The Levels the Teacher typed on Published Subjects, each once. */
    async levels(): Promise<string[]> {
      return (await db.query<{ level: string }>("SELECT DISTINCT level FROM subjects WHERE status = 'published' AND level <> '' ORDER BY level")).map((r) => r.level);
    },
    async publish(id: string): Promise<Subject | undefined> {
      const s = (await db.query<Subject>(`UPDATE subjects SET status = 'published' WHERE id = $1 RETURNING ${SUBJECT}`, [id]))[0];
      if (s) await audit(s, "publish");
      return s;
    },
    /**
     * Takes a Published Subject out of Students' Catalog at once, keeping everything in it and every
     * Student's Attempts and progress, so they return on republish. Audited when it changed anything.
     */
    async unpublish(id: string): Promise<Subject | undefined> {
      const s = await one(id, false);
      if (!s) return undefined;
      if (s.status !== "published") return s;
      await db.query("UPDATE subjects SET status = 'draft' WHERE id = $1", [id]);
      await audit(s, "unpublish");
      return { ...s, status: "draft" };
    },
    /**
     * Deletes a Subject for good: its Modules, Lessons and Exercises go with it, and so do Students'
     * Attempts and opened Lessons in it. Students' Conversations asked from it stay in My questions;
     * Question trends leaves them out. Audited. False when there was no such Subject.
     */
    async remove(id: string): Promise<boolean> {
      const s = await one(id, false);
      if (!s) return false;
      await db.query("DELETE FROM subjects WHERE id = $1", [id]);
      await audit(s, "delete");
      return true;
    },
    /** The newest audit entries first, at most `limit`: what the Teacher reads on CatalogEditor. */
    async latestAudit(limit = 20): Promise<AuditEntry[]> {
      return db.query<AuditEntry>("SELECT item, subject_id, action, at FROM audit_log ORDER BY at DESC, id DESC LIMIT $1", [limit]);
    },
    async auditLog(): Promise<AuditEntry[]> {
      return db.query<AuditEntry>("SELECT item, subject_id, action, at FROM audit_log ORDER BY at, id");
    },
    /** When this Subject was published (the title it had then). */
    async publishHistory(subjectId: string): Promise<AuditEntry[]> {
      if (!ID.test(subjectId)) return [];
      return db.query<AuditEntry>("SELECT item, subject_id, action, at FROM audit_log WHERE subject_id = $1 AND action = 'publish' ORDER BY at, id", [subjectId]);
    },
    async modules(subjectId: string): Promise<Module[]> {
      return db.query<Module>("SELECT id, subject_id, name, summary, position FROM modules WHERE subject_id = $1 ORDER BY position", [subjectId]);
    },
    /** The Modules of every Subject, in order, in one query: for pages that show many Subjects at once. */
    async allModules(): Promise<Module[]> {
      return db.query<Module>("SELECT id, subject_id, name, summary, position FROM modules ORDER BY subject_id, position");
    },
    async addModule(subjectId: string, p: { name: string; summary: string }): Promise<Module> {
      return (
        await db.query<Module>(
          `INSERT INTO modules (id, subject_id, name, summary, position)
           VALUES ($1, $2, $3, $4, COALESCE((SELECT max(position) + 1 FROM modules WHERE subject_id = $2), 1))
           RETURNING id, subject_id, name, summary, position`,
          [newId(), subjectId, p.name.trim(), p.summary.trim()],
        )
      )[0];
    },
    async renameModule(id: string, p: { name: string; summary: string }) {
      await db.query("UPDATE modules SET name = $2, summary = $3 WHERE id = $1", [id, p.name.trim(), p.summary.trim()]);
    },
    /** Swaps the Module with its neighbour; at the end of the list nothing changes. */
    async moveModule(id: string, direction: "up" | "down") {
      const m = (await db.query<Module>("SELECT id, subject_id, name, summary, position FROM modules WHERE id = $1", [id]))[0];
      if (!m) return;
      const siblings = await this.modules(m.subject_id);
      const i = siblings.findIndex((x) => x.id === id);
      const other = siblings[direction === "up" ? i - 1 : i + 1];
      if (!other) return;
      await db.query("UPDATE modules SET position = CASE id WHEN $1::uuid THEN $2::int ELSE $3::int END WHERE id IN ($1::uuid, $4::uuid)", [m.id, other.position, m.position, other.id]);
    },
  };
}
