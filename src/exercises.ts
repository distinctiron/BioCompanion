import { newId, type Database } from "./db/database";
import type { Kind } from "./media";

export const EXERCISE_TYPES = ["quick-check", "multiple-choice", "label-diagram", "short-answer", "ordering", "visualization", "simulation"] as const;
export type ExerciseType = (typeof EXERCISE_TYPES)[number];
/** The types this app can write and score so far; the others are built by later work. */
export const BUILT_TYPES: ExerciseType[] = ["multiple-choice", "visualization"];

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
export type ExerciseError = "errNeedTitle" | "errTypeNotBuilt" | "errNeedPrompt" | "errNeedTwoOptions" | "errNeedOneRight" | "errNoTarget" | "errNeedVisualization" | "errNeedArea" | "errNeedQuestion" | "errQuestionIncomplete";

export type Option = { text: string; correct: boolean };
/** The area the Teacher marked on an image or 3D model, as fractions of its width and height. */
export type Area = { x: number; y: number; w: number; h: number };
/** A question placed beside a Visualization: true or false (`truth` is the right one) or pick one (the right option is marked). */
export type Question = { text: string; format: "true-false" | "choice"; truth: boolean; options: Option[] };
/** How many questions may sit beside a Visualization. */
export const QUESTIONS = 3;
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
  visualization_id: string | null;
  area: Area | null;
  questions: Question[];
  /** Whether Students can rotate the 3D model; false for anything else. */
  rotate: boolean;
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
  visualizationId: string | null;
  area: Area | null;
  questions: Question[];
  rotate: boolean;
};
/** A question as a Student gets it: its text and the option texts of a pick-one, nothing that says which is right. */
export type StudentQuestion = { text: string; format: Question["format"]; options: string[] };
/** What a Student is given: the question and the option texts, nothing that says which is right. */
export type StudentExercise = {
  exercise: { id: string; title: string; type: ExerciseType; instructions: string; prompt: string; points: number; options: string[];
    visualization: { id: string; kind: Kind; clickable: boolean; rotate: boolean } | null;
    questions: StudentQuestion[];
  };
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
  'options', options, 'correct_feedback', correct_feedback, 'incorrect_feedback', incorrect_feedback,
  'visualization_id', visualization_id, 'area', area, 'questions', questions, 'rotate', rotate)`;
const COLS = `id, module_id, lesson_id, title, type, instructions, prompt, points, options, correct_feedback, incorrect_feedback, visualization_id, area, questions, rotate, status,
  (status = 'published' AND published IS DISTINCT FROM ${COPY}) AS changed`;
/** Every Exercise a Student can open now: Published, in a Published Subject, and its Lesson (if any) Published. */
const OPENABLE = `FROM exercises e JOIN modules m ON m.id = e.module_id JOIN subjects s ON s.id = m.subject_id LEFT JOIN lessons l ON l.id = e.lesson_id
  WHERE e.status = 'published' AND s.status = 'published' AND (e.lesson_id IS NULL OR l.status = 'published')`;
/** The parts of a visualization-based Attempt, or undefined when the click or an answer asked for is missing. */
function scoreVisualization(e: Content, answer: { click?: { x: number; y: number }; answers?: (string | undefined)[] }) {
  const parts: Part[] = [];
  const given: Record<string, unknown> = {};
  if (e.area) {
    const c = answer.click;
    if (!c || !Number.isFinite(c.x) || !Number.isFinite(c.y) || c.x < 0 || c.x > 1 || c.y < 0 || c.y > 1) return undefined;
    const { x, y, w, h } = e.area;
    parts.push({ label: e.prompt, correct: c.x >= x && c.x <= x + w && c.y >= y && c.y <= y + h });
    given.click = c;
  }
  const answers: (string | number)[] = [];
  for (const [i, q] of e.questions.entries()) {
    const a = answer.answers?.[i];
    if (q.format === "true-false") {
      if (a !== "true" && a !== "false") return undefined;
      parts.push({ label: q.text, correct: (a === "true") === q.truth });
      answers.push(a);
    } else {
      const n = /^\d+$/.test(a ?? "") ? Number(a) : -1;
      if (n < 0 || n >= q.options.length) return undefined;
      parts.push({ label: q.text, correct: q.options[n].correct });
      answers.push(n);
    }
  }
  given.answers = answers;
  return parts.length ? { parts, given } : undefined;
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** The marked area from its four raw values (x, y, width, height): inside the picture and not empty, else undefined. */
export function areaInput(values: unknown[]): Area | undefined {
  const [x, y, w, h] = values.map((v) => (str(v) === "" ? Number.NaN : Number(str(v))));
  const ok = [x, y, w, h].every(Number.isFinite) && x >= 0 && y >= 0 && w > 0.005 && h > 0.005 && x + w <= 1.0001 && y + h <= 1.0001;
  return ok ? { x, y, w, h } : undefined;
}

/** The questions beside a Visualization from raw values; a slot with nothing in it is left out. */
function questionsInput(raw: unknown): Question[] | undefined {
  const out: Question[] = [];
  for (const q of (Array.isArray(raw) ? raw : []).slice(0, QUESTIONS) as Record<string, unknown>[]) {
    const text = str(q?.text);
    const options = (Array.isArray(q?.options) ? (q.options as unknown[]) : []).map(str);
    if (!text && !options.some(Boolean)) continue;
    if (!text) return undefined;
    if (str(q.format) === "choice") {
      const marked = str(q.correct);
      const list = options.map((o, i) => ({ text: o, correct: marked === String(i) })).filter((o) => o.text);
      if (list.length < 2 || list.filter((o) => o.correct).length !== 1) return undefined;
      out.push({ text, format: "choice", truth: false, options: list });
    } else {
      if (!["true", "false"].includes(str(q.truth))) return undefined;
      out.push({ text, format: "true-false", truth: str(q.truth) === "true", options: [] });
    }
  }
  return out;
}

export type ExerciseInput = { ok: true; value: ExerciseValue } | { ok: false; error: ExerciseError };
/**
 * An Exercise from raw form values. A multiple choice Exercise needs a title, a prompt, at least
 * two options and exactly one marked right option (`correct` is the slot number of the radio).
 * A visualization-based one needs a title, a prompt and a Visualization in the library (`kind` is
 * what the library says it is, undefined when it is not there); an image or 3D model also a marked
 * area, and a video at least one question beside it; every question needs its right answer marked.
 * Only a 3D model can be rotated (`rotate` "on").
 */
function parse(raw: Record<string, unknown>, kind: Kind | undefined): ExerciseInput {
  const title = str(raw.title);
  const type = str(raw.type) as ExerciseType;
  if (!title) return { ok: false, error: "errNeedTitle" };
  if (!BUILT_TYPES.includes(type)) return { ok: false, error: "errTypeNotBuilt" };
  const prompt = str(raw.prompt);
  if (!prompt) return { ok: false, error: "errNeedPrompt" };
  const points = Number.parseInt(str(raw.points) || "1", 10);
  const base = {
    title,
    type,
    instructions: str(raw.instructions),
    prompt,
    points: Number.isFinite(points) && points > 0 ? points : 1,
    correctFeedback: str(raw.correctFeedback),
    incorrectFeedback: str(raw.incorrectFeedback),
  };
  if (type === "visualization") {
    const visualizationId = str(raw.visualization);
    if (!ID.test(visualizationId) || !kind) return { ok: false, error: "errNeedVisualization" };
    const area = kind === "video" ? undefined : areaInput([raw.areaX, raw.areaY, raw.areaW, raw.areaH]);
    if (kind !== "video" && !area) return { ok: false, error: "errNeedArea" };
    const questions = questionsInput(raw.questions);
    if (!questions) return { ok: false, error: "errQuestionIncomplete" };
    if (!area && !questions.length) return { ok: false, error: "errNeedQuestion" };
    return { ok: true, value: { ...base, options: [], visualizationId, area: area ?? null, questions, rotate: kind === "model" && str(raw.rotate) === "on" } };
  }
  const slots = (Array.isArray(raw.options) ? raw.options : []).map(str);
  const marked = str(raw.correct);
  const options = slots.map((text, i) => ({ text, correct: marked === String(i) })).filter((o) => o.text);
  if (options.length < 2) return { ok: false, error: "errNeedTwoOptions" };
  if (options.filter((o) => o.correct).length !== 1) return { ok: false, error: "errNeedOneRight" };
  return { ok: true, value: { ...base, options, visualizationId: null, area: null, questions: [], rotate: false } };
}

/**
 * Exercises tied to a Module or one Lesson, and the Attempts Students make at them. Scoring
 * happens here, from the Answer key, and the key is never part of anything a Student is given.
 * Who may call it is checked by the callers.
 */
export function exercises(db: Database) {
  const audit = (item: string, subjectId: string | null, action: string) =>
    db.query("INSERT INTO audit_log (id, item, subject_id, action) VALUES ($1, $2, $3, $4)", [newId(), item, subjectId, action]);
  const kindOf = async (vizId: string) =>
    ID.test(vizId) ? (await db.query<{ kind: Kind }>("SELECT kind FROM visualizations WHERE id = $1", [vizId]))[0]?.kind : undefined;
  const subjectOf = async (moduleId: string) => (await db.query<{ subject_id: string }>("SELECT subject_id FROM modules WHERE id = $1", [moduleId]))[0]?.subject_id ?? null;
  const api = {
    isId: (id: string) => ID.test(id),
    /** An Exercise from raw form values, checked against the Visualization it names as the library has it (see parse). */
    async input(raw: Record<string, unknown>): Promise<ExerciseInput> {
      return parse(raw, str(raw.type) === "visualization" ? await kindOf(str(raw.visualization)) : undefined);
    },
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
          `INSERT INTO exercises (id, module_id, lesson_id, title, type, instructions, prompt, points, options, correct_feedback, incorrect_feedback, visualization_id, area, questions, rotate)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, $12, $13::jsonb, $14::jsonb, $15) RETURNING ${COLS}`,
          [newId(), moduleId, target.lessonId ?? null, v.title, v.type, v.instructions, v.prompt, v.points, JSON.stringify(v.options), v.correctFeedback, v.incorrectFeedback, v.visualizationId, JSON.stringify(v.area), JSON.stringify(v.questions), v.rotate],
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
          `UPDATE exercises SET title = $2, type = $3, instructions = $4, prompt = $5, points = $6, options = $7::jsonb, correct_feedback = $8, incorrect_feedback = $9,
             visualization_id = $10, area = $11::jsonb, questions = $12::jsonb, rotate = $13
           WHERE id = $1 RETURNING ${COLS}`,
          [id, v.title, v.type, v.instructions, v.prompt, v.points, JSON.stringify(v.options), v.correctFeedback, v.incorrectFeedback, v.visualizationId, JSON.stringify(v.area), JSON.stringify(v.questions), v.rotate],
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
      const kind = e.visualization_id ? await kindOf(e.visualization_id) : undefined;
      return {
        exercise: {
          id: e.id, title: e.title, type: e.type, instructions: e.instructions, prompt: e.prompt, points: e.points, options: e.options.map((o) => o.text),
          visualization: kind && e.visualization_id
            ? { id: e.visualization_id, kind, clickable: kind !== "video" && !!e.area, rotate: kind === "model" && e.rotate === true }
            : null,
          questions: (e.questions ?? []).map((q) => ({ text: q.text, format: q.format, options: q.options.map((o) => o.text) })),
        },
        subject: { id: ctx.subject_id, title: ctx.subject },
        module: { id: e.module_id, name: ctx.module },
        lesson: e.lesson_id ? { id: e.lesson_id, title: ctx.lesson ?? "" } : null,
      };
    },
    /**
     * A Student's Attempt: scored here against the Answer key from the answers alone (any score or
     * other field the browser sends is not looked at). Multiple choice: the chosen option. Visualization-based:
     * the click (when there is an area to click in) and one answer per question beside it; each is one part.
     * "no-answer" when something asked is missing or invalid, undefined when the Exercise is not one the Student can open.
     */
    async submit(
      personId: string,
      id: string,
      answer: { choice?: string; click?: { x: number; y: number }; answers?: (string | undefined)[]; reasoning?: string },
    ): Promise<AttemptResult | "no-answer" | undefined> {
      const e = await api.openable(id);
      if (!e) return undefined;
      let parts: Part[];
      let given: Record<string, unknown>;
      if (e.type === "visualization") {
        const scored = scoreVisualization(e, answer);
        if (!scored) return "no-answer";
        ({ parts, given } = scored);
      } else {
        const chosen = /^\d+$/.test(answer.choice ?? "") ? Number(answer.choice) : -1;
        if (chosen < 0 || chosen >= e.options.length) return "no-answer";
        parts = [{ label: e.prompt, correct: e.options[chosen].correct }];
        given = { choice: chosen };
      }
      const score = Math.round((100 * parts.filter((p) => p.correct).length) / parts.length);
      const result: AttemptResult = { score, parts, feedback: score === 100 ? e.correct_feedback : e.incorrect_feedback, reasoning: str(answer.reasoning) };
      await db.query("INSERT INTO attempts (id, person_id, exercise_id, answers, score, results, reasoning) VALUES ($1, $2, $3, $4::jsonb, $5, $6::jsonb, $7)", [
        newId(), personId, id, JSON.stringify(given), result.score, JSON.stringify(result.parts), result.reasoning,
      ]);
      return result;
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
