import { QUESTIONS } from "@/exercises";
import { app, seeOther, signedInPerson } from "@/app-context";
import { exercises } from "@/exercises";

/**
 * POST /api/exercises/:id/attempts: a Student submits an Attempt. Only the chosen option and the
 * reasoning are read from the request; the score is worked out here, against the Answer key.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await signedInPerson();
  if (!me) return new Response("Sign in first", { status: 401 });
  if (me.role !== "Student") return new Response("Only a Student submits an attempt", { status: 403 });
  const { id } = await ctx.params;
  const x = exercises((await app()).db);
  const form = await req.formData();
  const text = (k: string) => (typeof form.get(k) === "string" ? (form.get(k) as string) : undefined);
  const num = (k: string) => (text(k) ? Number(text(k)) : Number.NaN);
  const click = Number.isFinite(num("clickX")) && Number.isFinite(num("clickY")) ? { x: num("clickX"), y: num("clickY") } : undefined;
  const answers = Array.from({ length: QUESTIONS }, (_, i) => text(`answer${i}`));
  const result = await x.submit(me.id, id, { choice: text("choice"), click, answers, reasoning: text("reasoning") });
  if (!result) return new Response("Not found", { status: 404 });
  const view = await x.forStudent(id);
  if (!view) return new Response("Not found", { status: 404 });
  const page = `/catalog/${view.subject.id}/exercises/${id}`;
  return seeOther(result === "no-answer" ? `${page}?choose=1` : page);
}
