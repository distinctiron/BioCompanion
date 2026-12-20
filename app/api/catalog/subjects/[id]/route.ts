import { revalidatePath } from "next/cache";
import { app, seeOther } from "@/app-context";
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
  const input = c.subjectInput({ title: form.get("title"), level: form.get("level") });
  if (!input) return new Response("A subject needs a title", { status: 400 });
  await c.updateSubject(id, input);
  return seeOther(`/teacher/catalog/${id}`);
}


/** DELETE /api/catalog/subjects/:id: the Teacher deletes the Subject (CatalogEditor's confirmed form posts to .../delete). */
export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const { id } = await ctx.params;
  if (!(await catalog((await app()).db).remove(id))) return new Response("Not found", { status: 404 });
  revalidatePath("/catalog", "layout");
  return new Response(null, { status: 204 });
}
