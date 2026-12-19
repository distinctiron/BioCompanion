import type { Database } from "./db/database";

/** What the Teacher may know about a joined Student: never email, Scores or Questions. */
export type RosterRow = { id: string; name: string; joinedAt: Date; lastActiveAt: Date | null };

export function roster(db: Database) {
  return {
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
