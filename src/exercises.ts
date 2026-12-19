import { newId, type Database } from "./db/database";

export const EXERCISE_TYPES = ["quick-check", "multiple-choice", "label-diagram", "short-answer", "ordering", "visualization", "simulation"] as const;
export type ExerciseType = (typeof EXERCISE_TYPES)[number];
/** The types this app can write and score so far; the others are built by later work. */
export const BUILT_TYPES: ExerciseType[] = ["multiple-choice"];

/** The label (in src/i18n/labels.ts) that names each Exercise type. */
export const TYPE_LABEL_KEY = {
  "quick-check": "typeQuickCheck",
  "multiple-choice": "typeMultipleChoice",
  "label-diagram": "typeLabelDiagram",
  "short-answer": "typeShortAnswer",
  ordering: "typeOrdering",
  visualization: "typeVisualization",
  simulation: "typeSimulation",
} as const satisfies Record<ExerciseType, string>;
/** Why an Exercise was not accepted: each is the name of a label that says it in the chosen language. */
export type ExerciseError = "errNeedTitle" | "errTypeNotBuilt" | "errNeedPrompt" | "errNeedTwoOptions" | "errNeedOneRight" | "errNoTarget";

export type Option = { text: string; correct: boolean };
/** What an Exercise says and how it is scored, Answer key included. */
type Content = {
  title: string;
  type: ExerciseType;
  instructions: string;
  prompt: string;
  points: number;
  options: Option[];
  correct_feedback: string;
  incorrect_feedback: string;
};
type Tied = { id: string; module_id: string; lesson_id: string | null };
/**
 * The Teacher's view of an Exercise: the working copy, Answer key included. Never sent to a Student.
 * changed: it is Published and the working copy has saved changes Students do not have yet.
 */
export type Exercise = Tied & Content & { status: "draft" | "published"; changed: boolean };
/** The copy of an Exercise as last published: what Students are shown and scored against. */
type PublishedExercise = Tied & Content;
export type ExerciseValue = {
  title: string;
  type: ExerciseType;
  instructions: string;
  prompt: string;
  points: number;
  options: Option[];
  correctFeedback: string;
  incorrectFeedback: string;
};
/** What a Student is given: the question and the option texts, nothing that says which is right. */
export type StudentExercise = {
  exercise: { id: string; title: string; type: ExerciseType; instructions: string; prompt: string; points: number; options: string[] };
  subject: { id: string; title: string };
  module: { id: string; name: string };
  lesson: { id: string; title: string } | null;
};
export type Part = { label: string; correct: boolean };
export type AttemptResult = { score: number; parts: Part[]; feedback: string; reasoning: string };
export type VisibleExercise = { id: string; module_id: string; lesson_id: string | null; title: string; type: ExerciseType };
export type ExerciseAudit = { item: string; action: string; at: string };

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The working copy as one value: what a publish stores as the published copy. */
const COPY = `jsonb_build_object('title', title, 'type', type, 'instructions', instructions, 'prompt', prompt, 'points', points,
  'options', options, 'correct_feedback', correct_feedback, 'incorrect_feedback', incorrect_feedback)`;
const COLS = `id, module_id, lesson_id, title, type, instructions, prompt, points, options, correct_feedback, incorrect_feedback, status,
  (status = 'published' AND published IS DISTINCT FROM ${COPY}) AS changed`;
/** Every Exercise a Student can open now: Published, in a Published Subject, and its Lesson (if any) Published. */
const OPENABLE = `FROM exercises e JOIN modules m ON m.id = e.module_id JOIN subjects s ON s.id = m.subject_id LEFT JOIN lessons l ON l.id = e.lesson_id
  WHERE e.status = 'published' AND s.status = 'published' AND (e.lesson_id IS NULL OR l.status = 'published')`;
/** Scores a chosen option against the Answer key; "no-answer" when nothing valid was chosen. Saves nothing. */
function score(e: Content, answer: { choice?: string; reasoning?: string }): AttemptResult | "no-answer" {
  const chosen = /^\d+$/.test(answer.choice ?? "") ? Number(answer.choice) : -1;
  if (chosen < 0 || chosen >= e.options.length) return "no-answer";
  const correct = e.options[chosen].correct;
  return {
    score: correct ? 100 : 0,
    parts: [{ label: e.prompt, correct }],
    feedback: correct ? e.correct_feedback : e.incorrect_feedback,
    reasoning: str(answer.reasoning),
  };
}
const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/**
 * An Exercise from raw form values. A multiple choice Exercise needs a title, a prompt, at least
 * two options and exactly one marked right option (`correct` is the slot number of the radio).
 */
export function exerciseInput(raw: Record<string, unknown>): { ok: true; value: ExerciseValue } | { ok: false; error: ExerciseError } {
  const title = str(raw.title);
  const type = str(raw.type) as ExerciseType;
  if (!title) return { ok: false, error: "errNeedTitle" };
  if (!BUILT_TYPES.includes(type)) return { ok: false, error: "errTypeNotBuilt" };
  const prompt = str(raw.prompt);
  if (!prompt) return { ok: false, error: "errNeedPrompt" };
  const slots = (Array.isArray(raw.options) ? raw.options : []).map(str);
  const marked = str(raw.correct);
  const options = slots.map((text, i) => ({ text, correct: marked === String(i) })).filter((o) => o.text);
  if (options.length < 2) return { ok: false, error: "errNeedTwoOptions" };
  if (options.filter((o) => o.correct).length !== 1) return { ok: false, error: "errNeedOneRight" };
  const points = Number.parseInt(str(raw.points) || "1", 10);
  return {
    ok: true,
    value: {
      title,
      type,
      instructions: str(raw.instructions),
      prompt,
      points: Number.isFinite(points) && points > 0 ? points : 1,
      options,
      correctFeedback: str(raw.correctFeedback),
      incorrectFeedback: str(raw.incorrectFeedback),
    },
  };
}

/**
 * Exercises tied to a Module or one Lesson, and the Attempts Students make at them. Scoring
 * happens here, from the Answer key, and the key is never part of anything a Student is given.
 * Who may call it is checked by the callers.
 */
export function exercises(db: Database) {
  const audit = (item: string, subjectId: string | null, action: string) =>
    db.query("INSERT INTO audit_log (id, item, subject_id, action) VALUES ($1, $2, $3, $4)", [newId(), item, subjectId, action]);
  const subjectOf = async (moduleId: string) => (await db.query<{ subject_id: string }>("SELECT subject_id FROM modules WHERE id = $1", [moduleId]))[0]?.subject_id ?? null;
  const api = {
    isId: (id: string) => ID.test(id),
    /** Adds a Draft Exercise to a Module, or to one of its Lessons; undefined when either is not found or they do not match. */
    async create(target: { moduleId?: string; lessonId?: string }, v: ExerciseValue): Promise<Exercise | undefined> {
      let moduleId = target.moduleId;
      if (target.lessonId) {
        if (!ID.test(target.lessonId)) return undefined;
        const l = (await db.query<{ module_id: string }>("SELECT module_id FROM lessons WHERE id = $1", [target.lessonId]))[0];
        if (!l) return undefined; // the Lesson decides the Module: a Module sent with it is ignored
        moduleId = l.module_id;
      }
      if (!moduleId || !ID.test(moduleId) || !(await subjectOf(moduleId))) return undefined;
      return (
        await db.query<Exercise>(
          `INSERT INTO exercises (id, module_id, lesson_id, title, type, instructions, prompt, points, options, correct_feedback, incorrect_feedback)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11) RETURNING ${COLS}`,
          [newId(), moduleId, target.lessonId ?? null, v.title, v.type, v.instructions, v.prompt, v.points, JSON.stringify(v.options), v.correctFeedback, v.incorrectFeedback],
        )
      )[0];
    },
    /**
     * Saves the working copy. A Published Exercise stays as Students have it until it is
     * published again (on its own, or with its Lesson).
     */
    async update(id: string, v: ExerciseValue): Promise<Exercise | undefined> {
      if (!ID.test(id)) return undefined;
      return (
        await db.query<Exercise>(
          `UPDATE exercises SET title = $2, type = $3, instructions = $4, prompt = $5, points = $6, options = $7::jsonb, correct_feedback = $8, incorrect_feedback = $9
           WHERE id = $1 RETURNING ${COLS}`,
          [id, v.title, v.type, v.instructions, v.prompt, v.points, JSON.stringify(v.options), v.correctFeedback, v.incorrectFeedback],
        )
      )[0];
    },
    /** The Teacher's view of one Exercise, Draft or not. */
    async get(id: string): Promise<Exercise | undefined> {
      return ID.test(id) ? (await db.query<Exercise>(`SELECT ${COLS} FROM exercises WHERE id = $1`, [id]))[0] : undefined;
    },
    /** The Exercises of a Subject grouped under their Module id, oldest first: Teacher's view. */
    async byModule(subjectId: string): Promise<Map<string, Exercise[]>> {
      const rows = ID.test(subjectId)
        ? await db.query<Exercise>(`SELECT ${COLS} FROM exercises WHERE module_id IN (SELECT id FROM modules WHERE subject_id = $1) ORDER BY created_at, id`, [subjectId])
        : [];
      const out = new Map<string, Exercise[]>();
      for (const e of rows) out.set(e.module_id, [...(out.get(e.module_id) ?? []), e]);
      return out;
    },
    /**
     * Publishes the working copy: from now on it is what Students see and are scored against.
     * A Module Exercise publishes on its own; a Lesson Exercise publishes with its Lesson, so this
     * leaves it alone. Audited whenever it changes what Students have.
     */
    async publish(id: string): Promise<Exercise | undefined> {
      const e = await api.get(id);
      if (!e || e.lesson_id) return undefined;
      if (e.status === "published" && !e.changed) return e;
      await db.query(`UPDATE exercises SET status = 'published', published = ${COPY} WHERE id = $1`, [id]);
      await audit(e.title, await subjectOf(e.module_id), "exercise-publish");
      return { ...e, status: "published", changed: false };
    },
    /** A Lesson is published: its Draft Exercises, and the saved changes to its Published ones, are published with it, each audited. */
    async publishWithLesson(lessonId: string) {
      const rows = await db.query<{ title: string; module_id: string }>(
        `UPDATE exercises SET status = 'published', published = ${COPY}
         WHERE lesson_id = $1 AND (status = 'draft' OR published IS DISTINCT FROM ${COPY}) RETURNING title, module_id`,
        [lessonId],
      );
      for (const r of rows) await audit(r.title, await subjectOf(r.module_id), "exercise-publish");
    },
    async unpublish(id: string): Promise<Exercise | undefined> {
      const e = await api.get(id);
      if (!e) return undefined;
      await db.query("UPDATE exercises SET status = 'draft' WHERE id = $1", [id]);
      if (e.status === "published") await audit(e.title, await subjectOf(e.module_id), "exercise-unpublish");
      return { ...e, status: "draft", changed: false };
    },
    async remove(id: string): Promise<boolean> {
      const e = await api.get(id);
      if (!e) return false;
      await audit(e.title, await subjectOf(e.module_id), "exercise-delete");
      await db.query("DELETE FROM exercises WHERE id = $1", [id]);
      return true;
    },
    /** The Teacher's record of publishing, unpublishing and deleting Exercises in a Subject. */
    async history(subjectId: string): Promise<ExerciseAudit[]> {
      if (!ID.test(subjectId)) return [];
      return db.query<ExerciseAudit>("SELECT item, action, at FROM audit_log WHERE subject_id = $1 AND action LIKE 'exercise-%' ORDER BY at, id", [subjectId]);
    },
    /** Every Exercise a Student can open now, with its title and type as published and no Answer key. */
    async visible(): Promise<VisibleExercise[]> {
      return db.query<VisibleExercise>(`SELECT e.id, e.module_id, e.lesson_id, e.published->>'title' AS title, e.published->>'type' AS type ${OPENABLE} ORDER BY e.created_at, e.id`);
    },
    /** One Exercise as published, Answer key included, for scoring; undefined unless a Student can open it. */
    async openable(id: string): Promise<PublishedExercise | undefined> {
      if (!ID.test(id)) return undefined;
      const row = (await db.query<Tied & { published: Content }>(`SELECT e.id, e.module_id, e.lesson_id, e.published ${OPENABLE} AND e.id = $1`, [id]))[0];
      return row && { id: row.id, module_id: row.module_id, lesson_id: row.lesson_id, ...row.published };
    },
    /** One Exercise as a Student gets it; undefined unless it is Published. Option texts only: no marks. */
    async forStudent(id: string): Promise<StudentExercise | undefined> {
      const e = await api.openable(id);
      if (!e) return undefined;
      const ctx = (
        await db.query<{ subject_id: string; subject: string; module: string; lesson: string | null }>(
          `SELECT s.id AS subject_id, s.title AS subject, m.name AS module, l.published_title AS lesson FROM modules m JOIN subjects s ON s.id = m.subject_id LEFT JOIN lessons l ON l.id = $2 WHERE m.id = $1`,
          [e.module_id, e.lesson_id],
        )
      )[0];
      return {
        exercise: { id: e.id, title: e.title, type: e.type, instructions: e.instructions, prompt: e.prompt, points: e.points, options: e.options.map((o) => o.text) },
        subject: { id: ctx.subject_id, title: ctx.subject },
        module: { id: e.module_id, name: ctx.module },
        lesson: e.lesson_id ? { id: e.lesson_id, title: ctx.lesson ?? "" } : null,
      };
    },
    /**
     * A Student's Attempt: scored here against the Answer key from the chosen option alone (any
     * score or other field the browser sends is not looked at). "no-answer" when nothing valid was chosen,
     * undefined when the Exercise is not one the Student can open.
     */
    async submit(personId: string, id: string, answer: { choice?: string; reasoning?: string }): Promise<AttemptResult | "no-answer" | undefined> {
      const e = await api.openable(id);
      if (!e) return undefined;
      const result = score(e, answer);
      if (result === "no-answer") return result;
      const chosen = Number(answer.choice);
      await db.query("INSERT INTO attempts (id, person_id, exercise_id, answers, score, results, reasoning) VALUES ($1, $2, $3, $4::jsonb, $5, $6::jsonb, $7)", [
        newId(), personId, id, JSON.stringify({ choice: chosen }), result.score, JSON.stringify(result.parts), result.reasoning,
      ]);
      return result;
    },
    /**
     * The Teacher's Preview: the working copy of an Exercise (a Draft too) as a Student would be
     * given it, and its answer scored against the working Answer key. Nothing is saved, so no
     * Attempt exists and no figure changes. Undefined when there is no such Exercise.
     */
    async preview(id: string, answer?: { choice?: string }): Promise<{ view: StudentExercise; result?: AttemptResult | "no-answer" } | undefined> {
      const e = await api.get(id);
      if (!e) return undefined;
      const ctx = (
        await db.query<{ subject_id: string; subject: string; module: string; lesson: string | null }>(
          `SELECT s.id AS subject_id, s.title AS subject, m.name AS module, l.title AS lesson FROM modules m JOIN subjects s ON s.id = m.subject_id LEFT JOIN lessons l ON l.id = $2 WHERE m.id = $1`,
          [e.module_id, e.lesson_id],
        )
      )[0];
      return {
        view: {
          exercise: { id: e.id, title: e.title, type: e.type, instructions: e.instructions, prompt: e.prompt, points: e.points, options: e.options.map((o) => o.text) },
          subject: { id: ctx.subject_id, title: ctx.subject },
          module: { id: e.module_id, name: ctx.module },
          lesson: e.lesson_id ? { id: e.lesson_id, title: ctx.lesson ?? "" } : null,
        },
        result: answer ? score(e, answer) : undefined,
      };
    },
    /** The Student's latest Attempt at an Exercise, the one that counts. */
    async latest(personId: string, id: string): Promise<AttemptResult | undefined> {
      if (!ID.test(id)) return undefined;
      const a = (
        await db.query<{ score: number; results: Part[]; reasoning: string }>(
          `SELECT score, results, reasoning FROM attempts WHERE person_id = $1 AND exercise_id = $2 ORDER BY at DESC, id DESC LIMIT 1`,
          [personId, id],
        )
      )[0];
      if (!a) return undefined;
      const e = await api.openable(id);
      if (!e) return undefined;
      return { score: a.score, parts: a.results, feedback: a.score === 100 ? e.correct_feedback : e.incorrect_feedback, reasoning: a.reasoning };
    },
    /** The latest score of each Exercise the Student has attempted, by Exercise id, with when. */
    async latestScores(personId: string): Promise<Map<string, { score: number; at: string }>> {
      const rows = await db.query<{ exercise_id: string; score: number; at: string }>(
        "SELECT DISTINCT ON (exercise_id) exercise_id, score, at FROM attempts WHERE person_id = $1 ORDER BY exercise_id, at DESC, id DESC",
        [personId],
      );
      return new Map(rows.map((r) => [r.exercise_id, { score: r.score, at: r.at }]));
    },
  };
  return api;
}
