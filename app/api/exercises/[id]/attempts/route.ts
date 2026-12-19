import { app, exerciseStore, seeOther, signedInPerson } from "@/app-context";
import { QUESTIONS } from "@/exercises";
import { stringEntries } from "@/form-entries";
import { cookieHeader, isHttps } from "@/session";
import { inFactory } from "@/settings";

/**
 * POST /api/exercises/:id/attempts: a Student submits an Attempt. Only the chosen option and the
 * reasoning are read from the request; the score is worked out here, against the Answer key.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await signedInPerson();
  if (!me) return new Response("Sign in first", { status: 401 });
  if (me.role !== "Student") return new Response("Only a Student submits an attempt", { status: 403 });
  const { id } = await ctx.params;
  const x = await exerciseStore();
  const form = await req.formData();
  const text = (k: string) => (typeof form.get(k) === "string" ? (form.get(k) as string) : undefined);
  const num = (k: string) => (text(k) ? Number(text(k)) : Number.NaN);
  const click = Number.isFinite(num("clickX")) && Number.isFinite(num("clickY")) ? { x: num("clickX"), y: num("clickY") } : undefined;
  const answers = Array.from({ length: QUESTIONS }, (_, i) => text(`answer${i}`));
  const fields = Object.fromEntries(Object.entries(stringEntries(form, ["choice", "reasoning"])).map(([k, v]) => [k, v[v.length - 1]]));
  const result = await x.submit(me.id, id, { choice: text("choice"), answer: text("answer"), reasoning: text("reasoning"), fields, click, answers });
  if (!result) return new Response("Not found", { status: 404 });
  const view = await x.forStudent(id);
  if (!view) return new Response("Not found", { status: 404 });
  const page = `/catalog/${view.subject.id}/exercises/${id}`;
  if (result === "blocked") {
    // Nothing is stored: the typed text comes back in the field, for a minute, so it can be edited.
    const res = seeOther(`${page}?rephrase=1`);
    res.headers.append("Set-Cookie", cookieHeader("answer-draft", encodeURIComponent(text("answer") ?? ""), { path: "/catalog", maxAge: 60, https: isHttps(req), framed: inFactory((await app()).settings) }));
    return res;
  }
  return seeOther(result === "no-answer" ? `${page}?choose=1` : page);
}
