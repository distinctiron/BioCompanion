import { newId, type Database } from "./db/database";

export type FlagStatus = "waiting" | "kept" | "changed";
export type StudentFlag = { id: string; exerciseId: string; subjectId: string; title: string; status: FlagStatus; note: string };
export type FlagOutcome = "flagged" | "already-flagged" | "not-flaggable";

/**
 * A Student's Flags on AI marks. Only the latest Attempt at an Exercise can be flagged, only when
 * the AI marked it (not a right answer that matched the Model answer exactly), once per Attempt.
 * A new Attempt withdraws the open Flag of the earlier ones (see exercises: storeAttempt).
 */
export function flags(db: Database) {
  const latestAttempt = async (personId: string, exerciseId: string) =>
    (await db.query<{ id: string; ai_marked: boolean; awaiting: boolean }>(
      "SELECT id, ai_marked, awaiting FROM attempts WHERE person_id = $1 AND exercise_id = $2 ORDER BY at DESC, id DESC LIMIT 1", [personId, exerciseId],
    ))[0];
  const ID = /^[0-9a-f-]{36}$/i;
  return {
    async flag(personId: string, exerciseId: string, note: string): Promise<FlagOutcome> {
      if (!ID.test(exerciseId)) return "not-flaggable";
      const a = await latestAttempt(personId, exerciseId);
      if (!a || !a.ai_marked || a.awaiting) return "not-flaggable";
      const rows = await db.query("INSERT INTO flags (id, attempt_id, note) VALUES ($1, $2, $3) ON CONFLICT (attempt_id) DO NOTHING RETURNING id", [newId(), a.id, note.trim().slice(0, 1000)]);
      return rows.length ? "flagged" : "already-flagged";
    },
    /** The Flag on the Student's latest Attempt at the Exercise, if any. */
    async forExercise(personId: string, exerciseId: string): Promise<{ status: FlagStatus; note: string } | undefined> {
      const a = await latestAttempt(personId, exerciseId);
      if (!a) return undefined;
      return (await db.query<{ status: FlagStatus; note: string }>("SELECT status, note FROM flags WHERE attempt_id = $1", [a.id]))[0];
    },
    /** Every Flag of the Student, newest first. */
    async forStudent(personId: string): Promise<StudentFlag[]> {
      const rows = await db.query<{ id: string; exercise_id: string; subject_id: string; title: string; status: FlagStatus; note: string }>(
        `SELECT f.id, e.id AS exercise_id, m.subject_id, e.title, f.status, f.note FROM flags f
         JOIN attempts a ON a.id = f.attempt_id JOIN exercises e ON e.id = a.exercise_id JOIN modules m ON m.id = e.module_id
         WHERE a.person_id = $1 ORDER BY f.created_at DESC, f.id`, [personId],
      );
      return rows.map((r) => ({ id: r.id, exerciseId: r.exercise_id, subjectId: r.subject_id, title: r.title, status: r.status, note: r.note }));
    },
  };
}
