import type { Database } from "./db/database";

/**
 * Flags: a Student's one-time request that the Teacher check an AI-marked short answer.
 * So far only the count the teacher menu shows; raising a Flag (ticket 17) and keeping or
 * changing the mark (ticket 18) belong here too. Nothing here says who raised a Flag.
 */
export function flags(db: Database) {
  return {
    /** How many Flags are still waiting for the Teacher's review. */
    async waitingCount(): Promise<number> {
      const [row] = await db.query<{ n: string | number }>("SELECT count(*) AS n FROM flags WHERE status = 'waiting'");
      return Number(row?.n ?? 0);
    },
  };
}
