import { newId, type Database } from "./db/database";

export type FlagStatus = "waiting" | "kept" | "changed";
export type StudentFlag = { id: string; exerciseId: string; subjectId: string; title: string; status: FlagStatus; note: string; comment: string };
/** A waiting Flag as the Teacher sees it: nothing says who flagged it. */
export type FlaggedAnswer = { id: string; title: string; subject: string; subjectId: string; lesson: string | null; prompt: string; modelAnswer: string; answer: string; mark: number; points: number; reasoning: string; note: string; at: string };
export type Decision = { mark: number | undefined; comment: string };
export type DecideOutcome = "decided" | "already-decided" | "not-found" | "invalid";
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
    async forExercise(personId: string, exerciseId: string): Promise<{ status: FlagStatus; note: string; comment: string } | undefined> {
      const a = await latestAttempt(personId, exerciseId);
      if (!a) return undefined;
      return (await db.query<{ status: FlagStatus; note: string; comment: string }>("SELECT status, note, comment FROM flags WHERE attempt_id = $1", [a.id]))[0];
    },
    /** Every Flag of the Student, newest first. */
    async forStudent(personId: string): Promise<StudentFlag[]> {
      const rows = await db.query<{ id: string; exercise_id: string; subject_id: string; title: string; status: FlagStatus; note: string; comment: string }>(
        `SELECT f.id, e.id AS exercise_id, m.subject_id, e.title, f.status, f.note, f.comment FROM flags f
         JOIN attempts a ON a.id = f.attempt_id JOIN exercises e ON e.id = a.exercise_id JOIN modules m ON m.id = e.module_id
         WHERE a.person_id = $1 ORDER BY f.created_at DESC, f.id`, [personId],
      );
      return rows.map((r) => ({ id: r.id, exerciseId: r.exercise_id, subjectId: r.subject_id, title: r.title, status: r.status, note: r.note, comment: r.comment }));
    },
    async waitingCount(): Promise<number> {
      return Number((await db.query<{ n: string | number }>("SELECT count(*) AS n FROM flags WHERE status = 'waiting'"))[0].n);
    },
    /** Waiting Flags, oldest first, optionally of one Subject. The Student is not selected at all. */
    async waiting(subjectId?: string): Promise<FlaggedAnswer[]> {
      const rows = await db.query<{ id: string; title: string; subject: string; subject_id: string; lesson: string | null; prompt: string; model_answer: string; answers: { text?: string }; score: number; points: number; reasoning: string; note: string; created_at: string }>(
        `SELECT f.id, e.title, s.title AS subject, s.id AS subject_id, l.title AS lesson, e.prompt, e.model_answer, a.answers, a.score, e.points, a.reasoning, f.note, f.created_at
         FROM flags f JOIN attempts a ON a.id = f.attempt_id JOIN exercises e ON e.id = a.exercise_id JOIN modules m ON m.id = e.module_id JOIN subjects s ON s.id = m.subject_id
         LEFT JOIN lessons l ON l.id = e.lesson_id
         WHERE f.status = 'waiting' AND ($1::text IS NULL OR s.id::text = $1) ORDER BY f.created_at, f.id`, [subjectId ?? null],
      );
      return rows.map((r) => ({ id: r.id, title: r.title, subject: r.subject, subjectId: r.subject_id, lesson: r.lesson, prompt: r.prompt, modelAnswer: r.model_answer, answer: r.answers.text ?? "", mark: r.score, points: r.points, reasoning: r.reasoning, note: r.note, at: String(r.created_at) }));
    },
    /**
     * The Teacher keeps the mark (`mark` undefined) or changes it to 0, 50 or 100, with a comment.
     * Final: only a waiting Flag is decided. A change rewrites the Attempt's Score, which is what Progress and Class progress read.
     */
    async decide(flagId: string, d: Decision): Promise<DecideOutcome> {
      if (!ID.test(flagId)) return "not-found";
      if (d.mark !== undefined && ![0, 50, 100].includes(d.mark)) return "invalid";
      const comment = d.comment.trim().slice(0, 1000);
      // One statement, so the decision and the new Score are written together or not at all.
      const won = await db.query<{ status: FlagStatus }>(
        `WITH won AS (
           UPDATE flags f SET status = CASE WHEN $2::int IS NOT NULL AND $2::int <> a.score THEN 'changed' ELSE 'kept' END, comment = $3, decided_at = now()
           FROM attempts a WHERE f.id = $1 AND f.status = 'waiting' AND a.id = f.attempt_id
           RETURNING f.attempt_id, f.status
         ), rescored AS (
           UPDATE attempts SET score = $2::int, results = (SELECT coalesce(jsonb_agg(p || jsonb_build_object('correct', $2::int = 100, 'mark', CASE WHEN $2::int = 100 THEN 'right' WHEN $2::int = 50 THEN 'partly' ELSE 'wrong' END)), '[]'::jsonb) FROM jsonb_array_elements(results) p)
           WHERE id IN (SELECT attempt_id FROM won WHERE status = 'changed')
           RETURNING id
         )
         SELECT won.status FROM won`,
        [flagId, d.mark ?? null, comment],
      );
      if (won.length) return "decided";
      return (await db.query("SELECT 1 FROM flags WHERE id = $1", [flagId])).length ? "already-decided" : "not-found";
    },
  };
}
