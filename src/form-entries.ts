import { QUESTIONS } from "./exercises";
/** The string entries of a form as name to values (in order), leaving out the names in `skip`. */
export function stringEntries(form: FormData, skip: readonly string[] = []): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string" && !skip.includes(k)) (out[k] ??= []).push(v);
  return out;
}

/** An answer to an Exercise as the form sends it: the chosen option, a short answer's text, the reasoning, the click on a picture, the answers to the questions beside it, and every other field (the parts of the other types). */
export function answerFrom(form: FormData): { choice?: string; answer?: string; reasoning?: string; fields: Record<string, string>; click?: { x: number; y: number }; answers: (string | undefined)[] } {
  const text = (k: string) => (typeof form.get(k) === "string" ? (form.get(k) as string) : undefined);
  const num = (k: string) => (text(k) ? Number(text(k)) : Number.NaN);
  const click = Number.isFinite(num("clickX")) && Number.isFinite(num("clickY")) ? { x: num("clickX"), y: num("clickY") } : undefined;
  const answers = Array.from({ length: QUESTIONS }, (_, i) => text(`answer${i}`));
  const fields = Object.fromEntries(Object.entries(stringEntries(form, ["choice", "reasoning"])).map(([k, v]) => [k, v[v.length - 1]]));
  return { choice: text("choice"), answer: text("answer"), reasoning: text("reasoning"), fields, click, answers };
}
