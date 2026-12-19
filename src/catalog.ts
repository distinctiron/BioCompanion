import { newId, type Database } from "./db/database";

export type Subject = { id: string; title: string; level: string; status: "draft" | "published" };
export type Module = { id: string; subject_id: string; name: string; summary: string; position: number };
export type AuditEntry = { item: string; action: string; at: string };

const SUBJECT = "id, title, level, status";

/**
 * The Catalog's rules: Subjects with a free-text Level and ordered Modules, Draft until the
 * Teacher publishes. Students only ever see Published Subjects. Who may call it is checked by the callers.
 */
export function catalog(db: Database) {
  const one = async (id: string, onlyPublished: boolean) => {
    if (!/^[0-9a-f-]{36}$/i.test(id)) return undefined;
    return (await db.query<Subject>(`SELECT ${SUBJECT} FROM subjects WHERE id = $1${onlyPublished ? " AND status = 'published'" : ""}`, [id]))[0];
  };
  return {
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
      if (s) await db.query("INSERT INTO audit_log (id, item, action) VALUES ($1, $2, 'publish')", [newId(), s.title]);
      return s;
    },
    async auditLog(): Promise<AuditEntry[]> {
      return db.query<AuditEntry>("SELECT item, action, at FROM audit_log ORDER BY at, id");
    },
    async modules(subjectId: string): Promise<Module[]> {
      return db.query<Module>("SELECT id, subject_id, name, summary, position FROM modules WHERE subject_id = $1 ORDER BY position", [subjectId]);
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
      await db.exec(
        `BEGIN; UPDATE modules SET position = ${other.position} WHERE id = '${m.id}'; UPDATE modules SET position = ${m.position} WHERE id = '${other.id}'; COMMIT;`,
      );
    },
  };
}
