import { revalidatePath } from "next/cache";
import { app } from "@/app-context";
import { catalog } from "@/catalog";
import { teacherOrResponse } from "@/ui/access";

/** POST /api/catalog/subjects/:id/publish: publishes at once, refreshing the cached Catalog pages. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const { id } = await ctx.params;
  const c = catalog((await app()).db);
  const s = c.isId(id) ? await c.publish(id) : undefined;
  if (!s) return new Response("Not found", { status: 404 });
  revalidatePath("/catalog", "layout");
  return Response.redirect(new URL(`/teacher/catalog/${id}`, req.url), 303);
}
