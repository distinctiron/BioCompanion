import { newId, type Database } from "./db/database";
import type { Kind } from "./media";
import { forStudent as studentSettings, parseSettings, scoreParts, type Fields, type Settings, type StudentSettings } from "./exercise-kinds";
import { normal, type ShortAnswerMarker } from "./marking";
import { STARTER } from "./simulation-assistant";
import { parseSimulation, type SimulationSettings } from "./simulation";

export const EXERCISE_TYPES = ["quick-check", "multiple-choice", "label-diagram", "short-answer", "ordering", "visualization", "simulation"] as const;
export type ExerciseType = (typeof EXERCISE_TYPES)[number];
/** The types this app can write and score so far; the others are built by later work. */
export const BUILT_TYPES: ExerciseType[] = ["quick-check", "multiple-choice", "label-diagram", "short-answer", "ordering", "visualization", "simulation"];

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
export type ExerciseError = "errNeedTitle" | "errTypeNotBuilt" | "errNeedPrompt" | "errNeedTwoOptions" | "errNeedOneRight" | "errNoTarget" | "errNeedVisualization" | "errNeedArea" | "errNeedQuestion" | "errQuestionIncomplete" | "errNeedQuestions" | "errNeedSteps" | "errNeedLabels" | "errNeedModelAnswer" | "errNeedSimulation" | "errSimulationNotBuilt";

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
  settings: Settings;
  /** A short answer's one Model answer: part of the Answer key, never given to a Student or to any AI but the marking model. */
  model_answer: string;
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
  settings: Settings;
  modelAnswer: string;
  correctFeedback: string;
  incorrectFeedback: string;
  visualizationId: string | null;
  area: Area | null;
  questions: Question[];
  rotate: boolean;
};
/** A question as a Student gets it: its text and the option texts of a pick-one, nothing that says which is right. */
export type StudentQuestion = { text: string; format: Question["format"]; options?: string[]; choices?: string[] };
/** What a Student is given: the question and the option texts, nothing that says which is right. */
export type StudentExercise = {
  exercise: { id: string; title: string; type: ExerciseType; instructions: string; prompt: string; points: number; options: string[];
    visualization: { id: string; kind: Kind; clickable: boolean; rotate: boolean } | null;
    questions: StudentQuestion[];
  } & Omit<StudentSettings, "questions">;
  subject: { id: string; title: string };
  module: { id: string; name: string };
  lesson: { id: string; title: string } | null;
};
export type Part = { label: string; correct: boolean; mark?: "right" | "partly" | "wrong" };
/** score is null while the Attempt is Awaiting marking (it still counts as Done). */
export type AttemptResult = { score: number | null; parts: Part[]; feedback: string; reasoning: string; aiMarked: boolean; awaiting: boolean; answer?: string };
export type VisibleExercise = { id: string; module_id: string; lesson_id: string | null; title: string; type: ExerciseType };
/** A Student's latest Attempt at an Exercise; `attempts` is how many they made. */
export type LatestAttempt = { exercise_id: string; person_id: string; score: number; attempts: number };
/** A span of time: from `since` (when given) up to, not including, `until` (when given). */
export type Window = { since?: Date; until?: Date };
export type ExerciseAudit = { item: string; action: string; at: string };

const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The working copy as one value: what a publish stores as the published copy. */
const COPY = `jsonb_build_object('title', title, 'type', type, 'instructions', instructions, 'prompt', prompt, 'points', points,
  'options', options, 'settings', settings, 'model_answer', model_answer, 'correct_feedback', correct_feedback, 'incorrect_feedback', incorrect_feedback,
  'visualization_id', visualization_id, 'area', area, 'questions', questions, 'rotate', rotate)`;
const COLS = `id, module_id, lesson_id, title, type, instructions, prompt, points, options, settings, model_answer, correct_feedback, incorrect_feedback, visualization_id, area, questions, rotate, status,
  (status = 'published' AND published IS DISTINCT FROM ${COPY}) AS changed`;
/** Every Exercise a Student can open now: Published, in a Published Subject, and its Lesson (if any) Published. */
const OPENABLE = `FROM exercises e JOIN modules m ON m.id = e.module_id JOIN subjects s ON s.id = m.subject_id LEFT JOIN lessons l ON l.id = e.lesson_id
  WHERE e.status = 'published' AND s.status = 'published' AND (e.lesson_id IS NULL OR l.status = 'published')`;
/** An answer as the browser sends it: the chosen option, a short answer's text, or the other types' fields; and the reasoning. */
export type Answer = { choice?: string; answer?: string; reasoning?: string; fields?: Record<string, string>; click?: { x: number; y: number }; answers?: (string | undefined)[] };
/** What an Attempt keeps of the answer. */
type Given = { choice: number } | { text: string } | Record<string, unknown>;
/** The types scored by a click and/or the questions beside them, not by settings of their own. */
const scoredByQuestionsBeside = (type: ExerciseType) => type === "visualization" || type === "simulation";
/** The parts of an Attempt at a Visualization or Simulation Exercise, or undefined when the click or an answer asked for is missing. */
function scoreQuestionsBeside(e: Content, answer: { click?: { x: number; y: number }; answers?: (string | undefined)[] }) {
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

/** How many Attempts Awaiting marking one pass of the marking job takes. */
const MARK_BATCH = 50;
const NO_VIZ = { visualizationId: null, area: null, questions: [], rotate: false };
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

/**
 * A Simulation Exercise from raw values: a title, a prompt, the code and its sliders (see
 * src/simulation.ts), and at least one question beside it, because the questions give the Score.
 * `raw.simulation` is `{ code, adjustable }`; `raw.questions` are as for a visualization-based one.
 */
export function simulationInput(raw: Record<string, unknown>): ExerciseInput {
  const title = str(raw.title);
  const prompt = str(raw.prompt);
  if (!title) return { ok: false, error: "errNeedTitle" };
  if (!prompt) return { ok: false, error: "errNeedPrompt" };
  const simulation = parseSimulation(raw.simulation);
  if (!simulation) return { ok: false, error: "errNeedSimulation" };
  const questions = questionsInput(raw.questions);
  if (!questions) return { ok: false, error: "errQuestionIncomplete" };
  if (!questions.length) return { ok: false, error: "errNeedQuestion" };
  return {
    ok: true,
    value: {
      ...commonFields(raw, title, "simulation", prompt),
      options: [], settings: { simulation } satisfies { simulation: SimulationSettings }, modelAnswer: "", visualizationId: null, area: null, questions, rotate: false,
    },
  };
}

/** Whether an Exercise can go to Students: a Simulation Exercise needs a Simulation built, not the starter placeholder. */
export const isBuilt = (settings: { simulation?: SimulationSettings } | null | undefined) => !!settings?.simulation && settings.simulation.code !== STARTER.code;

/** The fields every Exercise has, whatever its type: points default to 1 and are never below it. */
function commonFields(raw: Record<string, unknown>, title: string, type: ExerciseType, prompt: string) {
  const points = Number.parseInt(str(raw.points) || "1", 10);
  return {
    title,
    type,
    instructions: str(raw.instructions),
    prompt,
    points: Number.isFinite(points) && points > 0 ? points : 1,
    correctFeedback: str(raw.correctFeedback),
    incorrectFeedback: str(raw.incorrectFeedback),
  };
}

/** An Exercise of any type but a visualization-based one (which needs the library: see `exercises().input`). */
export const exerciseInput = (raw: Record<string, unknown>): ExerciseInput => parse(raw, undefined);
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
  const common = commonFields(raw, title, type, prompt);
  if (type === "simulation") return simulationInput(raw);
  if (type === "visualization") {
    const visualizationId = str(raw.visualization);
    if (!ID.test(visualizationId) || !kind) return { ok: false, error: "errNeedVisualization" };
    const area = kind === "video" ? undefined : areaInput([raw.areaX, raw.areaY, raw.areaW, raw.areaH]);
    if (kind !== "video" && !area) return { ok: false, error: "errNeedArea" };
    const questions = questionsInput(raw.questions);
    if (!questions) return { ok: false, error: "errQuestionIncomplete" };
    if (!area && !questions.length) return { ok: false, error: "errNeedQuestion" };
    return { ok: true, value: { ...common, options: [], settings: {}, modelAnswer: "", visualizationId, area: area ?? null, questions, rotate: kind === "model" && str(raw.rotate) === "on" } };
  }
  if (type === "short-answer") {
    const modelAnswer = str(raw.modelAnswer);
    return modelAnswer ? { ok: true, value: { ...common, options: [], settings: {}, modelAnswer, ...NO_VIZ } } : { ok: false, error: "errNeedModelAnswer" };
  }
  if (type !== "multiple-choice") {
    const parsed = parseSettings(type, (raw.fields ?? {}) as Fields);
    return parsed.ok ? { ok: true, value: { ...common, options: [], settings: parsed.settings, modelAnswer: "", ...NO_VIZ } } : parsed;
  }
  const slots = (Array.isArray(raw.options) ? raw.options : []).map(str);
  const marked = str(raw.correct);
  const options = slots.map((text, i) => ({ text, correct: marked === String(i) })).filter((o) => o.text);
  if (options.length < 2) return { ok: false, error: "errNeedTwoOptions" };
  if (options.filter((o) => o.correct).length !== 1) return { ok: false, error: "errNeedOneRight" };
  return { ok: true, value: { ...common, options, settings: {}, modelAnswer: "", ...NO_VIZ } };
}

/**
 * Exercises tied to a Module or one Lesson, and the Attempts Students make at them. Scoring
 * happens here, from the Answer key, and the key is never part of anything a Student is given.
 * Who may call it is checked by the callers.
 */
export function exercises(db: Database, mark?: ShortAnswerMarker) {
  const audit = (item: string, subjectId: string | null, action: string) =>
    db.query("INSERT INTO audit_log (id, item, subject_id, action) VALUES ($1, $2, $3, $4)", [newId(), item, subjectId, action]);
  const kindOf = async (vizId: string) =>
    ID.test(vizId) ? (await db.query<{ kind: Kind }>("SELECT kind FROM visualizations WHERE id = $1", [vizId]))[0]?.kind : undefined;
  const subjectOf = async (moduleId: string) => (await db.query<{ subject_id: string }>("SELECT subject_id FROM modules WHERE id = $1", [moduleId]))[0]?.subject_id ?? null;
  /** One row of the attempts table, as written. */
  type AttemptRow = { personId: string; exerciseId: string; answers: Given; score: number; parts: Part[]; reasoning: string; awaiting: boolean; aiMarked: boolean };
  const storeAttempt = async (r: AttemptRow) => {
    // A retry withdraws the open Flag on the earlier Attempts.
    await db.query("DELETE FROM flags WHERE status = 'waiting' AND attempt_id IN (SELECT id FROM attempts WHERE person_id = $1 AND exercise_id = $2)", [r.personId, r.exerciseId]);
    return db.query("INSERT INTO attempts (id, person_id, exercise_id, answers, score, results, reasoning, awaiting, ai_marked) VALUES ($1, $2, $3, $4::jsonb, $5, $6::jsonb, $7, $8, $9)", [
      newId(), r.personId, r.exerciseId, JSON.stringify(r.answers), r.score, JSON.stringify(r.parts), r.reasoning, r.awaiting, r.aiMarked,
    ]);
  };
  /**
   * Scores an answer against an Exercise's Answer key (the published copy for a Student, the working
   * copy in Preview) and saves nothing: the one marking code both use. Multiple choice from the chosen
   * option; Knowledge check, Ordering and Label the diagram part by part; a short answer equal to the
   * Model answer is right without the AI, any other is marked by the AI (Guard first), or is Awaiting
   * marking when the AI cannot be reached. Also gives what to keep of the answer, for an Attempt.
   */
  const scoreAnswer = async (e: Tied & Content, answer: Answer): Promise<{ result: AttemptResult; given: Given } | "no-answer" | "blocked"> => {
    const reasoning = str(answer.reasoning);
    if (e.type === "short-answer") {
      const text = (answer.answer ?? "").trim();
      if (!text) return "no-answer";
      const exact = normal(text) === normal(e.model_answer);
      const marking = exact ? ({ status: "marked", mark: 100 } as const) : mark ? await mark(e.prompt, e.model_answer, text) : ({ status: "unavailable" } as const);
      if (marking.status === "blocked") return "blocked";
      if (marking.status === "unavailable") return { given: { text }, result: { score: null, parts: [{ label: e.prompt, correct: false }], feedback: "", reasoning, aiMarked: false, awaiting: true, answer: text } };
      const score = marking.mark;
      return { given: { text }, result: { score, parts: [partOf(e.prompt, score)], feedback: score === 100 ? e.correct_feedback : e.incorrect_feedback, reasoning, aiMarked: !exact, awaiting: false, answer: text } };
    }
    let parts: Part[];
    let given: Given;
    if (scoredByQuestionsBeside(e.type)) {
      const scored = scoreQuestionsBeside(e, answer);
      if (!scored) return "no-answer";
      parts = scored.parts;
      given = scored.given;
    } else if (e.type === "multiple-choice") {
      const chosen = /^\d+$/.test(answer.choice ?? "") ? Number(answer.choice) : -1;
      if (chosen < 0 || chosen >= e.options.length) return "no-answer";
      parts = [{ label: e.prompt, correct: e.options[chosen].correct }];
      given = { choice: chosen };
    } else {
      const fields = answer.fields ?? {};
      const scored = scoreParts(e.id, e.type, e.settings ?? {}, fields);
      if (scored === "no-answer") return "no-answer";
      parts = scored;
      given = fields;
    }
    // Each part is worth the same: the score is the share of parts right.
    const score = Math.round((100 * parts.filter((p) => p.correct).length) / parts.length);
    return { given, result: { score, parts, feedback: score === 100 ? e.correct_feedback : e.incorrect_feedback, reasoning, aiMarked: false, awaiting: false } };
  };
  /** What a Student is given of an Exercise: no Answer key. `lessonTitle` is the Lesson's column to show: its published title, or its working one in Preview. */
  const studentExercise = async (e: Tied & Content, lessonTitle: "published_title" | "title"): Promise<StudentExercise> => {
    const ctx = (
      await db.query<{ subject_id: string; subject: string; module: string; lesson: string | null }>(
        `SELECT s.id AS subject_id, s.title AS subject, m.name AS module, l.${lessonTitle} AS lesson FROM modules m JOIN subjects s ON s.id = m.subject_id LEFT JOIN lessons l ON l.id = $2 WHERE m.id = $1`,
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
        ...studentSettings(e.id, e.type, e.settings ?? {}),
      },
      subject: { id: ctx.subject_id, title: ctx.subject },
      module: { id: e.module_id, name: ctx.module },
      lesson: e.lesson_id ? { id: e.lesson_id, title: ctx.lesson ?? "" } : null,
    };
  };
  /** The parts of an Attempt's stored answers, scored against the Answer key; "no-answer" when they do not fit it. */
  const scoreGiven = (e: PublishedExercise, answers: AttemptRow["answers"]): Part[] | "no-answer" => {
    if (e.type === "multiple-choice") {
      const chosen = (answers as { choice?: number }).choice;
      const option = typeof chosen === "number" ? e.options[chosen] : undefined;
      return option ? [{ label: e.prompt, correct: option.correct }] : "no-answer";
    }
    if (scoredByQuestionsBeside(e.type)) {
      const a = answers as { click?: { x: number; y: number }; answers?: unknown[] };
      return scoreQuestionsBeside(e, { click: a.click, answers: (a.answers ?? []).map(String) })?.parts ?? "no-answer";
    }
    return scoreParts(e.id, e.type, e.settings ?? {}, answers as Record<string, string>);
  };
  /** Each part is worth the same: the score is the share of parts right. */
  const share = (parts: Part[]) => Math.round((100 * parts.filter((p) => p.correct).length) / parts.length);
  /**
   * A correction was published: the earlier Attempts are marked again against the new Answer key,
   * and the Scores follow. Short answers are re-marked only when the Model answer changed: one equal
   * to the new Model answer is right at once; the others go back to the Guard and the AI, Awaiting
   * marking until done, and an open Flag on them is withdrawn (it was about the old mark). An Attempt
   * whose Flag the Teacher decided keeps that mark. `before` is the copy Students had; undefined or
   * of another type, there is nothing to compare, and the Attempts stay as they are.
   */
  const remark = async (before: Content | undefined, e: PublishedExercise) => {
    if (!before || before.type !== e.type) return;
    const rows = await db.query<{ id: string; answers: AttemptRow["answers"] }>(
      `SELECT a.id, a.answers FROM attempts a WHERE a.exercise_id = $1
         AND NOT EXISTS (SELECT 1 FROM flags f WHERE f.attempt_id = a.id AND f.status <> 'waiting') ORDER BY a.at, a.id`,
      [e.id],
    );
    let toMark = false;
    for (const a of rows) {
      if (e.type === "short-answer") {
        const text = (a.answers as { text?: string }).text ?? ""; // no text: the Guard blocked it later, nothing is kept to mark
        if (!text || normal(before.model_answer) === normal(e.model_answer)) continue;
        const exact = normal(text) === normal(e.model_answer);
        const parts = [partOf(e.prompt, exact ? 100 : 0)];
        await db.query("DELETE FROM flags WHERE attempt_id = $1 AND status = 'waiting'", [a.id]);
        await db.query("UPDATE attempts SET score = $2, results = $3::jsonb, awaiting = $4, ai_marked = false WHERE id = $1", [a.id, exact ? 100 : 0, JSON.stringify(parts), !exact]);
        toMark ||= !exact;
        continue;
      }
      // An answer the new key has no place for (a removed option) is wrong.
      const parts = scoreGiven(e, a.answers);
      if (parts === "no-answer" && e.type !== "multiple-choice") continue;
      const now = parts === "no-answer" ? [{ label: e.prompt, correct: false }] : parts;
      await db.query("UPDATE attempts SET score = $2, results = $3::jsonb WHERE id = $1", [a.id, share(now), JSON.stringify(now)]);
    }
    // Marking as many as one pass takes; what the AI could not take now is left for the scheduled job.
    if (toMark) for (let pass = 0; pass < 4 && (await api.markAwaiting()) === MARK_BATCH; pass++);
  };
  /** The copy Students had before a publish, if the Exercise was ever published. */
  const publishedCopy = async (id: string) => (await db.query<{ published: Content | null }>("SELECT published FROM exercises WHERE id = $1", [id]))[0]?.published ?? undefined;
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
          `INSERT INTO exercises (id, module_id, lesson_id, title, type, instructions, prompt, points, options, correct_feedback, incorrect_feedback, settings, model_answer, visualization_id, area, questions, rotate)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, $12::jsonb, $13, $14, $15::jsonb, $16::jsonb, $17) RETURNING ${COLS}`,
          [newId(), moduleId, target.lessonId ?? null, v.title, v.type, v.instructions, v.prompt, v.points, JSON.stringify(v.options), v.correctFeedback, v.incorrectFeedback, JSON.stringify(v.settings), v.modelAnswer, v.visualizationId, JSON.stringify(v.area), JSON.stringify(v.questions), v.rotate],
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
          `UPDATE exercises SET title = $2, type = $3, instructions = $4, prompt = $5, points = $6, options = $7::jsonb, correct_feedback = $8, incorrect_feedback = $9, settings = $10::jsonb, model_answer = $11,
             visualization_id = $12, area = $13::jsonb, questions = $14::jsonb, rotate = $15
           WHERE id = $1 RETURNING ${COLS}`,
          [id, v.title, v.type, v.instructions, v.prompt, v.points, JSON.stringify(v.options), v.correctFeedback, v.incorrectFeedback, JSON.stringify(v.settings), v.modelAnswer, v.visualizationId, JSON.stringify(v.area), JSON.stringify(v.questions), v.rotate],
        )
      )[0];
    },
    /** Saves the Simulation the Simulation assistant built into the working copy, as `update` does: Students get it when it is published. */
    async setSimulation(id: string, simulation: SimulationSettings): Promise<Exercise | undefined> {
      if (!ID.test(id) || !parseSimulation(simulation)) return undefined;
      return (await db.query<Exercise>(`UPDATE exercises SET settings = $2::jsonb WHERE id = $1 AND type = 'simulation' RETURNING ${COLS}`, [id, JSON.stringify({ simulation })]))[0];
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
      if (e.type === "simulation" && !isBuilt(e.settings)) return undefined;
      if (e.status === "published" && !e.changed) return e;
      const before = await publishedCopy(id);
      await db.query(`UPDATE exercises SET status = 'published', published = ${COPY} WHERE id = $1`, [id]);
      await audit(e.title, await subjectOf(e.module_id), "exercise-publish");
      await remark(before, e);
      return { ...e, status: "published", changed: false };
    },
    /** A Lesson is published: its Draft Exercises, and the saved changes to its Published ones, are published with it, each audited. */
    async publishWithLesson(lessonId: string) {
      const rows = await db.query<{ id: string; title: string; module_id: string; before: Content | null }>(
        `SELECT id, title, module_id, published AS before FROM exercises WHERE lesson_id = $1 AND (status = 'draft' OR published IS DISTINCT FROM ${COPY})`,
        [lessonId],
      );
      await db.query(`UPDATE exercises SET status = 'published', published = ${COPY} WHERE id = ANY($1::uuid[])`, [rows.map((r) => r.id)]);
      for (const r of rows) {
        await audit(r.title, await subjectOf(r.module_id), "exercise-publish");
        const now = await api.get(r.id);
        if (now) await remark(r.before ?? undefined, now);
      }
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
    /**
     * Each Student's latest Attempt at each Exercise, with how many Attempts they made: the one
     * rule for "latest" that class-wide figures rest on. Ids are for counting; callers never show them.
     */
    async latestPerStudent(window: Window = {}): Promise<LatestAttempt[]> {
      const rows = await db.query<Omit<LatestAttempt, "attempts"> & { attempts: string | number }>(
        `SELECT DISTINCT ON (a.person_id, a.exercise_id) a.exercise_id, a.person_id, a.score,
           (SELECT count(*) FROM attempts b WHERE b.person_id = a.person_id AND b.exercise_id = a.exercise_id
              AND ($1::timestamptz IS NULL OR b.at >= $1) AND ($2::timestamptz IS NULL OR b.at < $2)) AS attempts
         FROM attempts a JOIN people p ON p.id = a.person_id AND p.role = 'Student'
         WHERE ($1::timestamptz IS NULL OR a.at >= $1) AND ($2::timestamptz IS NULL OR a.at < $2)
         ORDER BY a.person_id, a.exercise_id, a.at DESC, a.id DESC`,
        [window.since?.toISOString() ?? null, window.until?.toISOString() ?? null],
      );
      return rows.map((r) => ({ ...r, attempts: Number(r.attempts) }));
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
      return e && studentExercise(e, "published_title");
    },
    /**
     * A Student's Attempt, scored here against the Answer key (any score or other field the browser
     * sends is not looked at). A multiple choice Exercise is scored from the chosen option alone. A
     * short answer equal to the Model answer (ignoring capitals and extra spaces) is right without the
     * AI; any other passes the Guard and is marked by the AI, or saved Awaiting marking (and Done)
     * when the AI cannot be reached. "no-answer" when nothing valid was given, "blocked" when the
     * Guard refused a short answer (nothing is stored), undefined when the Student cannot open the Exercise.
     */
    async submit(personId: string, id: string, answer: Answer): Promise<AttemptResult | "no-answer" | "blocked" | undefined> {
      const e = await api.openable(id);
      if (!e) return undefined;
      const scored = await scoreAnswer(e, answer);
      if (typeof scored === "string") return scored;
      const { result, given } = scored;
      await storeAttempt({ personId, exerciseId: id, answers: given, score: result.score ?? 0, parts: result.parts, reasoning: result.reasoning, awaiting: result.awaiting, aiMarked: result.aiMarked });
      return result;
    },
    /**
     * The scheduled job: marks the Attempts that are Awaiting marking, Guard first. One the AI still
     * cannot take stays waiting; one the Guard now blocks is marked wrong and its text is not kept.
     * Returns how many were settled.
     */
    async markAwaiting(): Promise<number> {
      if (!mark) return 0;
      const rows = await db.query<{ id: string; exercise_id: string; answers: { text?: string } }>(`SELECT id, exercise_id, answers FROM attempts WHERE awaiting ORDER BY at, id LIMIT ${MARK_BATCH}`);
      let settled = 0;
      for (const a of rows) {
        const e = await api.openable(a.exercise_id);
        if (!e) continue; // not open to Students now (unpublished): it waits, its text is kept
        const text = a.answers.text ?? "";
        const m = text ? await mark(e.prompt, e.model_answer, text) : ({ status: "blocked" } as const);
        if (m.status === "unavailable") continue;
        const score = m.status === "marked" ? m.mark : 0;
        const parts = [partOf(e.prompt, score)];
        await db.query("UPDATE attempts SET awaiting = false, ai_marked = $2, score = $3, results = $4::jsonb, answers = $5::jsonb WHERE id = $1", [
          a.id, m.status === "marked", score, JSON.stringify(parts), JSON.stringify(m.status === "marked" ? { text } : {}),
        ]);
        settled++;
      }
      return settled;
    },
    /**
     * The Teacher's Preview: the working copy of an Exercise (a Draft too) as a Student would be
     * given it, and its answer scored against the working Answer key. Nothing is saved, so no
     * Attempt exists and no figure changes. Undefined when there is no such Exercise.
     */
    async preview(id: string, answer?: Answer): Promise<{ view: StudentExercise; result?: AttemptResult | "no-answer" | "blocked" } | undefined> {
      const e = await api.get(id);
      if (!e) return undefined;
      const scored = answer && (await scoreAnswer(e, answer));
      return { view: await studentExercise(e, "title"), result: typeof scored === "object" ? scored.result : scored };
    },
    /** The Student's latest Attempt at an Exercise, the one that counts. */
    async latest(personId: string, id: string): Promise<AttemptResult | undefined> {
      if (!ID.test(id)) return undefined;
      const a = (
        await db.query<{ score: number; results: Part[]; reasoning: string; awaiting: boolean; ai_marked: boolean; answers: { text?: string } }>(
          `SELECT score, results, reasoning, awaiting, ai_marked, answers FROM attempts WHERE person_id = $1 AND exercise_id = $2 ORDER BY at DESC, id DESC LIMIT 1`,
          [personId, id],
        )
      )[0];
      if (!a) return undefined;
      const e = await api.openable(id);
      if (!e) return undefined;
      return {
        score: a.awaiting ? null : a.score,
        parts: a.results,
        feedback: a.awaiting ? "" : a.score === 100 ? e.correct_feedback : e.incorrect_feedback,
        reasoning: a.reasoning,
        aiMarked: a.ai_marked,
        awaiting: a.awaiting,
        answer: a.answers.text,
      };
    },
    /** The latest score of each Exercise the Student has attempted, by Exercise id, with when; null while Awaiting marking. */
    async latestScores(personId: string): Promise<Map<string, { score: number | null; awaiting: boolean; aiMarked: boolean; at: string }>> {
      const rows = await db.query<{ exercise_id: string; score: number; awaiting: boolean; ai_marked: boolean; at: string }>(
        "SELECT DISTINCT ON (exercise_id) exercise_id, score, awaiting, ai_marked, at FROM attempts WHERE person_id = $1 ORDER BY exercise_id, at DESC, id DESC",
        [personId],
      );
      return new Map(rows.map((r) => [r.exercise_id, { score: r.awaiting ? null : r.score, awaiting: r.awaiting, aiMarked: r.ai_marked, at: r.at }]));
    },
  };
  return api;
}

const partOf = (label: string, mark: number): Part => ({ label, correct: mark === 100, mark: mark === 100 ? "right" : mark === 50 ? "partly" : "wrong" });
