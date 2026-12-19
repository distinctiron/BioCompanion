import { revalidatePath } from "next/cache";
import { app } from "@/app-context";
import { catalog } from "@/catalog";
import { teacherOrResponse } from "@/ui/access";

/** POST /api/catalog/subjects/:id/publish: publishes at once, refreshing the cached Catalog pages. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const { id } = await ctx.params;
  const s = await catalog((await app()).db).publish(/^[0-9a-f-]{36}$/i.test(id) ? id : "00000000-0000-0000-0000-000000000000");
  if (!s) return new Response("Not found", { status: 404 });
  revalidatePath("/catalog", "layout");
  return Response.redirect(new URL(`/teacher/catalog/${id}`, req.url), 303);
}
