import { app, seeOther } from "@/app-context";
import { catalog } from "@/catalog";
import { lessons } from "@/lessons";
import { teacherOrResponse } from "@/ui/access";

/** POST /api/catalog/modules/:id/lessons: the Teacher adds a Draft Lesson at the end of the Module. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const { id } = await ctx.params;
  const db = (await app()).db;
  const l = lessons(db);
  const form = await req.formData();
  const subject = String(form.get("subject") ?? "");
  const input = l.input({ title: form.get("title"), body: "" });
  if (!input) return new Response("A lesson needs a title", { status: 400 });
  if (!l.isId(id) || !(await db.query("SELECT 1 FROM modules WHERE id = $1", [id])).length) return new Response("Not found", { status: 404 });
  await l.add(id, input);
  return seeOther(catalog(db).isId(subject) ? `/teacher/catalog/${subject}` : "/teacher/catalog");
}
