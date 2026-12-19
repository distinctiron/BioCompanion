import { revalidatePath } from "next/cache";
import { app, seeOther } from "@/app-context";
import { catalog } from "@/catalog";
import { lessons } from "@/lessons";
import { teacherOrResponse } from "@/ui/access";

/** POST /api/catalog/lessons/:id: the Teacher saves the Lesson's working copy; with action=publish, publishes it too. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const { id } = await ctx.params;
  const db = (await app()).db;
  const l = lessons(db);
  const form = await req.formData();
  const input = l.input({ title: form.get("title"), body: form.get("body") });
  if (!input) return new Response("A lesson needs a title", { status: 400 });
  const publish = form.get("action") === "publish";
  if (!(await l.save(id, input, { publish }))) return new Response("Not found", { status: 404 });
  // Published catalog pages are cached; a publish refreshes them (architecture: "refreshed on publish").
  if (publish) revalidatePath("/catalog", "layout");
  const subject = String(form.get("subject") ?? "");
  return seeOther(catalog(db).isId(subject) ? `/teacher/catalog/${subject}#lesson-${id}` : "/teacher/catalog");
}
