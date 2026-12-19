import { app } from "@/app-context";
import { catalog } from "@/catalog";
import { teacherOrResponse } from "@/ui/access";

/** POST /api/catalog/modules/:id: the Teacher moves a Module up or down (form field "move"). */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const { id } = await ctx.params;
  const form = await req.formData();
  const move = form.get("move");
  if (move !== "up" && move !== "down") return new Response("Move up or down", { status: 400 });
  const back = String(form.get("subject") ?? "");
  const c = catalog((await app()).db);
  if (c.isId(id)) await c.moveModule(id, move);
  return Response.redirect(new URL(c.isId(back) ? `/teacher/catalog/${back}` : "/teacher/catalog", req.url), 303);
}
