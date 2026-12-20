import { forStudent, scoreParts, type Settings } from "./exercise-kinds";
import type { AttemptResult, Part } from "./exercises";
import { parseSimulation } from "./simulation";

/**
 * An exercise drafted in the generation studio, in the form a Student answers it on the Exercise page:
 * choices to pick, text to type, steps to order, labels to place on a picture. A label-the-diagram and a
 * visualization-based draft also have a picture, drawn by the draft's code in the locked frame (no sliders).
 * The answer key is part of the draft: the studio is the Teacher's own, and the preview checks an answer
 * in the page (a short answer is marked by the marking model). Nothing here is saved or counted.
 */
export type StudioQuestion = { text: string; choices: string[]; answer: number };
export type StudioExercise =
  | { type: "quick-check"; prompt: string; questions: StudioQuestion[] }
  | { type: "multiple-choice"; prompt: string; choices: string[]; answer: number }
  | { type: "short-answer"; prompt: string; modelAnswer: string }
  | { type: "ordering"; prompt: string; steps: string[] }
  | { type: "label-diagram"; prompt: string; labels: { text: string; x: number; y: number }[] }
  | { type: "visualization"; prompt: string; questions: StudioQuestion[] };
export type StudioExerciseType = StudioExercise["type"];

/** The exercise form of each studio kind; a Visualization and a Simulation have none (they are code with sliders). */
export const FORM_OF: Record<string, StudioExerciseType | undefined> = {
  "Quick knowledge check": "quick-check",
  "Multiple choice": "multiple-choice",
  "Label the diagram": "label-diagram",
  "Short answer": "short-answer",
  Ordering: "ordering",
  "Visualization-based": "visualization",
};
/** The forms whose picture is the draft's code, run in the locked frame. */
export const hasPicture = (type: StudioExerciseType | undefined) => type === "label-diagram" || type === "visualization";

const TEXT_MAX = 500;
const LIMITS = { questions: 5, choices: 6, steps: 8, labels: 8 };

/** What the assistant is asked to reply with, as one JSON object, for each form. */
export const SHAPE: Record<StudioExerciseType, string> = {
  "quick-check": `{"prompt": string, "questions": [{"text": string, "choices": [string, ...], "answer": number}]}: 1 to ${LIMITS.questions} questions, each with 2 to ${LIMITS.choices} choices (a true-or-false question has the choices "True" and "False", in the teacher's language) and "answer", the index of the one right choice`,
  "multiple-choice": `{"prompt": string, "choices": [string, ...], "answer": number}: the question, 2 to ${LIMITS.choices} choices, and "answer", the index of the one right choice`,
  "short-answer": `{"prompt": string, "modelAnswer": string}: the question the student answers in a sentence or two, and the model answer it is marked against`,
  ordering: `{"prompt": string, "steps": [string, ...]}: 2 to ${LIMITS.steps} steps, in the right order (the student is shown them shuffled)`,
  "label-diagram": `{"code": string, "prompt": string, "labels": [{"text": string, "x": number, "y": number}]}: the code draws the picture once (no sliders, no report needed); 1 to ${LIMITS.labels} labels, each with the spot it belongs at, x and y as a share (0 to 1) of the picture's width and height`,
  visualization: `{"code": string, "prompt": string, "questions": [{"text": string, "choices": [string, ...], "answer": number}]}: the code draws the picture the questions are about (no sliders, no report needed); 1 to 3 questions beside it, each with 2 to ${LIMITS.choices} choices and "answer", the index of the one right choice`,
};

const str = (v: unknown) => (typeof v === "string" ? v.trim().slice(0, TEXT_MAX) : "");
const strings = (v: unknown, min: number, max: number) => {
  const list = Array.isArray(v) ? v.map(str) : [];
  return list.length >= min && list.length <= max && list.every(Boolean) ? list : undefined;
};
const index = (v: unknown, n: number) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) < n ? (v as number) : undefined);

function questions(v: unknown, max: number): StudioQuestion[] | undefined {
  if (!Array.isArray(v) || v.length < 1 || v.length > max) return undefined;
  const out: StudioQuestion[] = [];
  for (const q of v as Record<string, unknown>[]) {
    const text = str(q?.text);
    const choices = strings(q?.choices, 2, LIMITS.choices);
    const answer = choices && index(q?.answer, choices.length);
    if (!text || !choices || answer === undefined) return undefined;
    out.push({ text, choices, answer });
  }
  return out;
}

/** The exercise in the assistant's JSON, if it is a whole one of this form; undefined otherwise. */
export function parseStudioExercise(type: StudioExerciseType, raw: unknown): StudioExercise | undefined {
  const r = (raw ?? {}) as Record<string, unknown>;
  const prompt = str(r.prompt);
  if (!prompt) return undefined;
  switch (type) {
    case "quick-check": {
      const qs = questions(r.questions, LIMITS.questions);
      return qs && { type, prompt, questions: qs };
    }
    case "visualization": {
      const qs = questions(r.questions, 3);
      return qs && { type, prompt, questions: qs };
    }
    case "multiple-choice": {
      const choices = strings(r.choices, 2, LIMITS.choices);
      const answer = choices && index(r.answer, choices.length);
      return choices && answer !== undefined ? { type, prompt, choices, answer } : undefined;
    }
    case "short-answer": {
      const modelAnswer = str(r.modelAnswer);
      return modelAnswer ? { type, prompt, modelAnswer } : undefined;
    }
    case "ordering": {
      const steps = strings(r.steps, 2, LIMITS.steps);
      return steps && new Set(steps).size === steps.length ? { type, prompt, steps } : undefined;
    }
    case "label-diagram": {
      const list = Array.isArray(r.labels) ? (r.labels as Record<string, unknown>[]) : [];
      if (list.length < 1 || list.length > LIMITS.labels) return undefined;
      const labels = list.map((l) => ({ text: str(l?.text), x: Number(l?.x), y: Number(l?.y) }));
      const fine = labels.every((l) => l.text && l.x >= 0 && l.x <= 1 && l.y >= 0 && l.y <= 1);
      return fine ? { type, prompt, labels } : undefined;
    }
  }
}

/**
 * A draft from the assistant's JSON for a studio kind: an exercise in its own form (with the code of its
 * picture, when it has one), or a Visualization's or Simulation's code and sliders. Undefined when it does not fit.
 */
export function parseStudioDraft(kind: string, raw: unknown): { code: string; adjustable: { id: string; label: string; min: number; max: number; step: number; value: number }[]; exercise: StudioExercise | null } | undefined {
  const type = FORM_OF[kind];
  if (!type) {
    const sim = parseSimulation(raw);
    return sim && { ...sim, exercise: null };
  }
  const exercise = parseStudioExercise(type, raw);
  if (!exercise) return undefined;
  if (!hasPicture(type)) return { code: "", adjustable: [], exercise };
  const picture = parseSimulation({ code: (raw as Record<string, unknown>).code, adjustable: [] });
  return picture && { code: picture.code, adjustable: [], exercise };
}

/** The settings the full app's exercise types keep, so the studio shows and scores them the same way. */
const asQuickCheck = (qs: StudioQuestion[]): Settings => ({
  questions: qs.map((q) => ({ text: q.text, format: "choice", options: q.choices.map((text, j) => ({ text, correct: j === q.answer })) })),
});

/** What the student is shown: the steps shuffled as on the Exercise page, the labels without their spots. */
export function studentForm(id: string, e: StudioExercise): { steps?: string[]; labels?: string[] } {
  if (e.type === "ordering") return { steps: forStudent(id, "ordering", { steps: e.steps }).steps };
  if (e.type === "label-diagram") return { labels: e.labels.map((l) => l.text) };
  return {};
}

const result = (parts: Part[]): AttemptResult => ({
  score: Math.round((100 * parts.filter((p) => p.correct).length) / parts.length),
  parts, feedback: "", reasoning: "", aiMarked: false, awaiting: false,
});

/**
 * Checks a student's answer to a drafted exercise (the form's fields, as the Exercise page names them:
 * choice, q0…, pos0…, x0/y0…), part by part as the full app scores it; "no-answer" when nothing was answered.
 * A short answer is marked by the marking model instead (see the studio's markShortAnswer).
 */
export function checkStudioAnswer(id: string, e: StudioExercise, answers: Record<string, string>): AttemptResult | "no-answer" {
  switch (e.type) {
    case "multiple-choice": {
      if (!/^\d+$/.test(answers.choice ?? "")) return "no-answer";
      return result([{ label: e.prompt, correct: Number(answers.choice) === e.answer }]);
    }
    case "quick-check":
    case "visualization": {
      const parts = scoreParts(id, "quick-check", asQuickCheck(e.questions), answers);
      return parts === "no-answer" ? parts : result(parts);
    }
    case "ordering": {
      const parts = scoreParts(id, "ordering", { steps: e.steps }, answers);
      return parts === "no-answer" ? parts : result(parts);
    }
    case "label-diagram": {
      const parts = scoreParts(id, "label-diagram", { labels: e.labels }, answers);
      return parts === "no-answer" ? parts : result(parts);
    }
    case "short-answer":
      return "no-answer";
  }
}
