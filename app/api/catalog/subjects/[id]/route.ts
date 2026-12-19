import { app } from "@/app-context";
import { catalog } from "@/catalog";
import { teacherOrResponse } from "@/ui/access";

/** POST /api/catalog/subjects/:id: the Teacher edits a Subject's title and Level. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const { id } = await ctx.params;
  const c = catalog((await app()).db);
  if (!(await c.subject(id))) return new Response("Not found", { status: 404 });
  const form = await req.formData();
  const title = String(form.get("title") ?? "").trim();
  if (!title) return new Response("A subject needs a title", { status: 400 });
  await c.updateSubject(id, { title, level: String(form.get("level") ?? "") });
  return Response.redirect(new URL(`/teacher/catalog/${id}`, req.url), 303);
}

/** DELETE /api/catalog/subjects/:id: only the Teacher may; deleting a Subject is built with ticket 25. */
export async function DELETE() {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  return new Response("Deleting a subject is not built yet", { status: 405 });
}
