import { revalidatePath } from "next/cache";
import { app, seeOther } from "@/app-context";
import { catalog } from "@/catalog";
import { exerciseInput, exercises, type ExerciseError } from "@/exercises";
import { teacherOrResponse } from "@/ui/access";
import { cookieHeader, isHttps } from "@/session";
import { inFactory } from "@/settings";

/** The form's values, kept for a minute so the editor can show them again with the reason the save was refused. */
const DRAFT_COOKIE = "exercise-draft";
const PLAIN = ["title", "type", "instructions", "prompt", "points", "correct", "correctFeedback", "incorrectFeedback", "option"];
const keep = (form: FormData) => {
  const one = (k: string) => text(form.get(k));
  return encodeURIComponent(JSON.stringify({
    title: one("title"), type: one("type"), instructions: one("instructions"), prompt: one("prompt"), points: one("points"), correct: one("correct"),
    correctFeedback: one("correctFeedback"), incorrectFeedback: one("incorrectFeedback"), options: form.getAll("option").map((o) => text(o)), raw: Object.fromEntries(Object.entries(fields(form)).filter(([k]) => !PLAIN.includes(k))),
  }));
};
/** Every field of the form but the few the editor handles itself, in order, for the type settings. */
function fields(form: FormData): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const [k, v] of form.entries()) if (typeof v === "string" && !["subject", "action", "module", "lesson"].includes(k)) (out[k] ??= []).push(v);
  return out;
}
function text(v: FormDataEntryValue | null) { return typeof v === "string" ? v : ""; }

/**
 * POST /api/catalog/exercises/:id (id "new" makes one): the Teacher saves an Exercise, and with
 * action=publish, unpublish or delete changes whether Students see it. Each of those is audited.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const { id } = await ctx.params;
  const { db, settings } = await app();
  const x = exercises(db);
  const form = await req.formData();
  const action = text(form.get("action"));
  const subject = text(form.get("subject"));
  const back = catalog(db).isId(subject) ? `/teacher/catalog/${subject}` : "/teacher/catalog";
  if (id !== "new" && action === "delete") {
    if (!(await x.remove(id))) return new Response("Not found", { status: 404 });
    revalidatePath("/catalog", "layout");
    return seeOther(back);
  }
  let exercise = id === "new" ? undefined : await x.get(id);
  if (id !== "new" && !exercise) return new Response("Not found", { status: 404 });
  if (action === "unpublish" && exercise) {
    await x.unpublish(id);
  } else {
    const input = exerciseInput({
      title: form.get("title"), type: form.get("type"), instructions: form.get("instructions"), prompt: form.get("prompt"), points: form.get("points"),
      options: form.getAll("option"), correct: form.get("correct"), fields: fields(form), correctFeedback: form.get("correctFeedback"), incorrectFeedback: form.get("incorrectFeedback"),
    });
    if (!input.ok) return refused(req, form, id, back, exercise?.id, input.error, inFactory(settings));
    if (exercise) {
      exercise = await x.update(id, input.value);
    } else {
      exercise = await x.create({ moduleId: text(form.get("module")) || undefined, lessonId: text(form.get("lesson")) || undefined }, input.value);
      if (!exercise) return refused(req, form, id, back, undefined, "errNoTarget", inFactory(settings));
    }
    if (action === "publish" && exercise) await x.publish(exercise.id);
  }
  revalidatePath("/catalog", "layout");
  return seeOther(exercise ? `${back}/exercises/${exercise.id}` : back);
}

/** Back to the editor with the reason and what was typed, instead of a bare error page. */
function refused(req: Request, form: FormData, id: string, back: string, existing: string | undefined, error: ExerciseError, framed: boolean) {
  const target = id === "new" ? new URLSearchParams() : undefined;
  if (target) for (const k of ["module", "lesson"]) if (text(form.get(k))) target.set(k, text(form.get(k)));
  const q = new URLSearchParams(target);
  q.set("error", error);
  const res = seeOther(`${back}/exercises/${existing ?? "new"}?${q}`);
  res.headers.append("Set-Cookie", cookieHeader(DRAFT_COOKIE, keep(form), { path: "/teacher", maxAge: 60, https: isHttps(req), framed }));
  return res;
}
