import { app, seeOther, signedInPerson } from "@/app-context";
import { exercises } from "@/exercises";
import { flags } from "@/flags";

/** POST /api/exercises/:id/flag: a Student flags the AI mark on their latest Attempt, with an optional note. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await signedInPerson();
  if (!me) return new Response("Sign in first", { status: 401 });
  if (me.role !== "Student") return new Response("Only a Student flags a mark", { status: 403 });
  const { id } = await ctx.params;
  const { db } = await app();
  const view = await exercises(db).forStudent(id);
  if (!view) return new Response("Not found", { status: 404 });
  const note = (await req.formData()).get("note");
  const outcome = await flags(db).flag(me.id, id, typeof note === "string" ? note : "");
  const page = `/catalog/${view.subject.id}/exercises/${id}`;
  return seeOther(outcome === "not-flaggable" ? `${page}?flag=refused` : page);
}
