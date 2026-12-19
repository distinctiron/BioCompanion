import type { ExerciseError, Option } from "./exercises";

/**
 * What the Teacher sets for the types with more than one scored part, Answer key included:
 * a Knowledge check's questions, an Ordering's steps in their right order, a diagram's labels with
 * the spot marked for each (x and y as a share of the picture, 0 to 1). Never sent to a Student.
 */
export type Question = { text: string; format: "true-false" | "choice"; options: Option[] };
export type Settings = {
  questions?: Question[];
  steps?: string[];
  visualizationId?: string;
  labels?: { text: string; x: number; y: number }[];
};
/** What a Student is given of those settings: the questions' choices, the steps shuffled, the labels without spots. */
export type StudentSettings = {
  questions?: { text: string; format: Question["format"]; choices: string[] }[];
  steps?: string[];
  visualizationId?: string;
  labels?: string[];
};
export type Fields = Record<string, string[]>;
export const QUESTION_SLOTS = 5;
export const CHOICE_SLOTS = 4;
export const STEP_SLOTS = 6;
/** How close, as a share of the picture's width, a label must be dropped to its spot. */
export const SPOT_RADIUS = 0.1;
const ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const one = (f: Fields, k: string) => (f[k]?.[0] ?? "").trim();
const many = (f: Fields, k: string) => (f[k] ?? []).map((s) => s.trim());
type Parsed = { ok: true; settings: Settings } | { ok: false; error: ExerciseError };

/** The type's settings from the raw form fields; why not, as a label name. */
export function parseSettings(type: string, f: Fields): Parsed {
  if (type === "quick-check") {
    const texts = many(f, "qText");
    const questions: Question[] = [];
    for (let i = 0; i < texts.length; i++) {
      if (!texts[i]) continue;
      if ((many(f, "qFormat")[i] ?? "") === "true-false") {
        const right = one(f, `q${i}tf`);
        if (right !== "0" && right !== "1") return { ok: false, error: "errQuestionIncomplete" };
        questions.push({ text: texts[i], format: "true-false", options: [{ text: "", correct: right === "0" }, { text: "", correct: right === "1" }] });
      } else {
        const marked = one(f, `q${i}correct`);
        const options = many(f, `q${i}choice`).map((text, j) => ({ text, correct: marked === String(j) })).filter((o) => o.text);
        if (options.length < 2 || options.filter((o) => o.correct).length !== 1) return { ok: false, error: "errQuestionIncomplete" };
        questions.push({ text: texts[i], format: "choice", options });
      }
    }
    return questions.length ? { ok: true, settings: { questions } } : { ok: false, error: "errNeedQuestions" };
  }
  if (type === "ordering") {
    const steps = many(f, "step").filter(Boolean);
    return steps.length >= 2 ? { ok: true, settings: { steps } } : { ok: false, error: "errNeedSteps" };
  }
  if (type === "label-diagram") {
    const visualizationId = one(f, "vizId");
    const texts = many(f, "labelText");
    const labels = texts
      .map((text, i) => ({ text, x: Number(many(f, "labelX")[i]), y: Number(many(f, "labelY")[i]), spot: !!many(f, "labelX")[i] && !!many(f, "labelY")[i] }))
      .filter((l) => l.text);
    const marked = labels.every((l) => l.spot && l.x >= 0 && l.x <= 1 && l.y >= 0 && l.y <= 1);
    if (!ID.test(visualizationId) || !labels.length || !marked) return { ok: false, error: "errNeedLabels" };
    return { ok: true, settings: { visualizationId, labels: labels.map(({ text, x, y }) => ({ text, x, y })) } };
  }
  return { ok: true, settings: {} };
}

/** The same shuffle every time for one Exercise (so scoring can find it again), never the right order. */
export function shuffled(id: string, n: number): number[] {
  let h = 2166136261;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0;
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822519) >>> 0;
    const j = h % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  if (n > 1 && order.every((v, i) => v === i)) order.push(order.shift()!);
  return order;
}

export function forStudent(id: string, type: string, s: Settings): StudentSettings {
  if (type === "quick-check") return { questions: (s.questions ?? []).map((q) => ({ text: q.text, format: q.format, choices: q.format === "choice" ? q.options.map((o) => o.text) : [] })) };
  if (type === "ordering") return { steps: shuffled(id, (s.steps ?? []).length).map((i) => s.steps![i]) };
  if (type === "label-diagram") return { visualizationId: s.visualizationId, labels: (s.labels ?? []).map((l) => l.text) };
  return {};
}

/** Each part right or wrong from the Student's answers; "no-answer" when nothing was answered. */
export function scoreParts(id: string, type: string, s: Settings, a: Record<string, string>): { label: string; correct: boolean }[] | "no-answer" {
  if (type === "quick-check") {
    const qs = s.questions ?? [];
    if (!qs.some((_, i) => /^\d+$/.test(a[`q${i}`] ?? ""))) return "no-answer";
    return qs.map((q, i) => ({ label: q.text, correct: q.options[Number(a[`q${i}`])]?.correct === true }));
  }
  if (type === "ordering") {
    const steps = s.steps ?? [];
    const order = shuffled(id, steps.length);
    if (!order.some((_, j) => /^\d+$/.test(a[`pos${j}`] ?? ""))) return "no-answer";
    return order.map((orig, j) => ({ label: steps[orig], correct: Number(a[`pos${j}`]) === orig + 1 }));
  }
  if (type === "label-diagram") {
    const labels = s.labels ?? [];
    const at = (i: number) => [Number(a[`x${i}`]), Number(a[`y${i}`])] as const;
    const placed = (i: number) => a[`x${i}`] !== undefined && a[`x${i}`] !== "" && a[`y${i}`] !== "" && Number.isFinite(at(i)[0]) && Number.isFinite(at(i)[1]);
    if (!labels.some((_, i) => placed(i))) return "no-answer";
    return labels.map((l, i) => ({ label: l.text, correct: placed(i) && Math.hypot(at(i)[0] - l.x, at(i)[1] - l.y) <= SPOT_RADIUS }));
  }
  return "no-answer";
}

/** The settings as the form's fields again, to fill the editor in (the inverse of parseSettings). */
export function formFields(s: Settings): Fields {
  const f: Fields = {};
  (s.questions ?? []).forEach((q, i) => {
    (f.qText ??= [])[i] = q.text;
    (f.qFormat ??= [])[i] = q.format;
    if (q.format === "true-false") f[`q${i}tf`] = [q.options[0].correct ? "0" : "1"];
    else {
      f[`q${i}choice`] = q.options.map((o) => o.text);
      f[`q${i}correct`] = [String(q.options.findIndex((o) => o.correct))];
    }
  });
  if (s.steps) f.step = s.steps;
  if (s.visualizationId) f.vizId = [s.visualizationId];
  if (s.labels) {
    f.labelText = s.labels.map((l) => l.text);
    f.labelX = s.labels.map((l) => String(l.x));
    f.labelY = s.labels.map((l) => String(l.y));
  }
  return f;
}
