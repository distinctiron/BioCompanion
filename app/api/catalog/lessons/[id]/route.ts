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
  const existing = await l.get(id);
  if (!existing) return new Response("Not found", { status: 404 });
  const form = await req.formData();
  const input = l.input({ title: form.get("title"), body: form.get("body") });
  if (!input) return new Response("A lesson needs a title", { status: 400 });
  await l.save(id, input);
  if (form.get("action") === "publish") {
    await l.publish(id);
    revalidatePath("/catalog", "layout");
  }
  const subject = String(form.get("subject") ?? "");
  return seeOther(catalog(db).isId(subject) ? `/teacher/catalog/${subject}#lesson-${id}` : "/teacher/catalog");
}
