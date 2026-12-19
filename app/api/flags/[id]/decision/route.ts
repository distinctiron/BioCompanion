import { app, seeOther } from "@/app-context";
import { teacherOrResponse } from "@/ui/access";
import { flags } from "@/flags";

/** POST /api/flags/:id/decision: the Teacher keeps the AI mark or changes it, with a comment; final once made (a second decision answers 409). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const { id } = await ctx.params;
  const form = await req.formData();
  const text = (k: string) => { const v = form.get(k); return typeof v === "string" ? v : ""; };
  const mark = text("decision") === "change" ? Number(text("mark")) : undefined;
  const outcome = await flags((await app()).db).decide(id, { mark, comment: text("comment") });
  if (outcome === "not-found") return new Response("Not found", { status: 404 });
  if (outcome === "already-decided") return new Response("This flagged answer has already been decided. The decision is final.", { status: 409 });
  if (outcome === "invalid") return new Response("The mark must be 0, 50 or 100 percent", { status: 400 });
  return seeOther("/teacher/flagged");
}
