import { catalog } from "@/catalog";
import { app, library, seeOther } from "@/app-context";
import { teacherOrResponse } from "@/ui/access";
import { revalidatePath } from "next/cache";

/** POST /api/catalog/lessons/:id/visualizations: the Teacher embeds, removes or moves a Visualization in a Lesson (action=embed|remove|up|down). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const { id } = await ctx.params;
  const form = await req.formData();
  const lib = await library();
  const viz = String(form.get("visualization") ?? "");
  const action = form.get("action");
  if (action === "embed") {
    if (!(await lib.place(id, viz))) return new Response("Not found", { status: 404 });
  } else if (action === "remove") await lib.unplace(id, viz);
  else if (action === "up" || action === "down") await lib.move(id, viz, action);
  else return new Response("Unknown action", { status: 400 });
  revalidatePath("/catalog", "layout");
  const subject = String(form.get("subject") ?? "");
  return seeOther(catalog((await app()).db).isId(subject) ? `/teacher/catalog/${subject}#lesson-${id}` : "/teacher/catalog");
}
