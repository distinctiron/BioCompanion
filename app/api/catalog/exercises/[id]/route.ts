import { revalidatePath } from "next/cache";
import { app, seeOther } from "@/app-context";
import { catalog } from "@/catalog";
import { exerciseInput, exercises } from "@/exercises";
import { teacherOrResponse } from "@/ui/access";

const text = (v: FormDataEntryValue | null) => (typeof v === "string" ? v : "");

/**
 * POST /api/catalog/exercises/:id (id "new" makes one): the Teacher saves an Exercise, and with
 * action=publish, unpublish or delete changes whether Students see it. Each of those is audited.
 */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const { id } = await ctx.params;
  const db = (await app()).db;
  const x = exercises(db);
  const form = await req.formData();
  const action = text(form.get("action"));
  const subject = text(form.get("subject"));
  const back = catalog(db).isId(subject) ? `/teacher/catalog/${subject}` : "/teacher/catalog";
  if (id !== "new" && action === "delete") {
    if (!(await x.remove(id))) return new Response("Not found", { status: 404 });
    revalidatePath("/catalog", "layout");
    return seeOther(back);
  }
  let exercise = id === "new" ? undefined : await x.get(id);
  if (id !== "new" && !exercise) return new Response("Not found", { status: 404 });
  if (action === "unpublish" && exercise) {
    await x.unpublish(id);
  } else {
    const input = exerciseInput({
      title: form.get("title"), type: form.get("type"), instructions: form.get("instructions"), prompt: form.get("prompt"), points: form.get("points"),
      options: form.getAll("option"), correct: form.get("correct"), correctFeedback: form.get("correctFeedback"), incorrectFeedback: form.get("incorrectFeedback"),
    });
    if (!input.ok) return new Response(input.error, { status: 400 });
    if (exercise) {
      exercise = await x.update(id, input.value);
    } else {
      exercise = await x.create({ moduleId: text(form.get("module")) || undefined, lessonId: text(form.get("lesson")) || undefined }, input.value);
      if (!exercise) return new Response("That module or lesson was not found, or the lesson is not in that module", { status: 400 });
    }
    if (action === "publish" && exercise) await x.publish(exercise.id);
  }
  revalidatePath("/catalog", "layout");
  return seeOther(exercise ? `${back}/exercises/${exercise.id}` : back);
}
