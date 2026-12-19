import { newId, type Database } from "./db/database";

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** What the Teacher may know about a joined Student: never email, Scores or Questions. */
export type RosterRow = { id: string; name: string; joinedAt: Date; lastActiveAt: Date | null };

export function roster(db: Database) {
  return {
    /**
     * Removes a Student from the Class: deletes the account and everything they stored (Attempts with
     * their Flags, Lesson opens, Conversations), so Class progress recomputes without them, and writes
     * an audit entry with when. One statement, so it happens whole or not at all. The entry names no
     * one: the Student's details go with the account. Only Students; anyone else is "not-found".
     */
    async remove(studentId: string): Promise<"removed" | "not-found"> {
      if (!ID.test(studentId)) return "not-found";
      const gone = await db.query(
        `WITH person AS (DELETE FROM people WHERE id = $1 AND role = 'Student' RETURNING id),
              attempts_gone AS (DELETE FROM attempts WHERE person_id IN (SELECT id FROM person) RETURNING id),
              opens_gone AS (DELETE FROM lesson_opens WHERE person_id IN (SELECT id FROM person) RETURNING 1),
              audit AS (INSERT INTO audit_log (id, item, action) SELECT $2, 'Student removed from the class', 'remove-student' FROM person RETURNING id)
         SELECT id FROM person`,
        [studentId, newId()],
      );
      return gone.length ? "removed" : "not-found";
    },
    /** Joined Students, oldest first, optionally those whose name contains `search`. */
    async list(search = ""): Promise<RosterRow[]> {
      const like = `%${search.trim().replace(/[\\%_]/g, "\\$&")}%`;
      const rows = await db.query<{ id: string; name: string; created_at: Date; last_active_at: Date | null }>(
        "SELECT id, name, created_at, last_active_at FROM people WHERE role = 'Student' AND name ILIKE $1 ORDER BY created_at, name",
        [like],
      );
      return rows.map((r) => ({ id: r.id, name: r.name, joinedAt: new Date(r.created_at), lastActiveAt: r.last_active_at && new Date(r.last_active_at) }));
    },
    /** Notes that the person used the app at `at` (now by default); My account counts 12 months unused from it. */
    async markActive(personId: string, at: Date = new Date()): Promise<void> {
      await db.query("UPDATE people SET last_active_at = $2 WHERE id = $1", [personId, at]);
    },
  };
}
