import { app } from "@/app-context";
import { catalog } from "@/catalog";
import { teacherOrResponse } from "@/ui/access";

/** POST /api/catalog/subjects/:id/modules: the Teacher adds a Module at the end of the Subject's list. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const { id } = await ctx.params;
  const c = catalog((await app()).db);
  if (!(await c.subject(id))) return new Response("Not found", { status: 404 });
  const form = await req.formData();
  const name = String(form.get("name") ?? "").trim();
  if (!name) return new Response("A module needs a name", { status: 400 });
  await c.addModule(id, { name, summary: String(form.get("summary") ?? "") });
  return Response.redirect(new URL(`/teacher/catalog/${id}`, req.url), 303);
}
