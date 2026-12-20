import { revalidatePath } from "next/cache";
import { app, seeOther } from "@/app-context";
import { catalog } from "@/catalog";
import { lessons } from "@/lessons";
import { teacherOrResponse } from "@/ui/access";

/**
 * POST /api/catalog/lessons/:id: with action=discard or move (module) the Teacher discards or moves a Draft Lesson;
 * otherwise saves the Lesson's working copy; with action=publish, publishes it too.
 * action=unpublish takes it away from Students; action=delete deletes it (CatalogEditor asks first). Both are audited.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const { id } = await ctx.params;
  const db = (await app()).db;
  const l = lessons(db);
  const form = await req.formData();
  const subject = String(form.get("subject") ?? "");
  const back = catalog(db).isId(subject) ? `/teacher/catalog/${subject}` : "/teacher/catalog";
  const action = form.get("action");
  // Unpublish and delete act on the Lesson as it is; nothing typed in its form is saved.
  if (action === "unpublish" || action === "delete") {
    const done = action === "delete" ? await l.remove(id) : await l.unpublish(id);
    if (!done) return new Response("Not found", { status: 404 });
    revalidatePath("/catalog", "layout");
    return seeOther(action === "delete" ? back : `${back}#lesson-${id}`);
  }
  if (action === "discard") {
    if (!(await l.discard(id))) return new Response("Not found", { status: 404 });
    return seeOther(back);
  }
  if (action === "move") {
    if (!(await l.move(id, String(form.get("module") ?? "")))) return new Response("Not found", { status: 404 });
    return seeOther(`${back}#lesson-${id}`);
  }
  const input = l.input({ title: form.get("title"), body: form.get("body") });
  if (!input) return new Response("A lesson needs a title", { status: 400 });
  const publish = action === "publish";
  if (!(await l.save(id, input, { publish }))) return new Response("Not found", { status: 404 });
  // Published catalog pages are cached; a publish refreshes them (architecture: "refreshed on publish").
  if (publish) revalidatePath("/catalog", "layout");
  return seeOther(back === "/teacher/catalog" ? back : `${back}#lesson-${id}`);
}
