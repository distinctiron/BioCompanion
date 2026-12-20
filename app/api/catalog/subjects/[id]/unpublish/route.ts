import { revalidatePath } from "next/cache";
import { app, seeOther } from "@/app-context";
import { catalog } from "@/catalog";
import { teacherOrResponse } from "@/ui/access";

/** POST /api/catalog/subjects/:id/unpublish: takes the Subject out of Students' Catalog at once, refreshing the cached pages. */
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const { id } = await ctx.params;
  if (!(await catalog((await app()).db).unpublish(id))) return new Response("Not found", { status: 404 });
  revalidatePath("/catalog", "layout");
  return seeOther(`/teacher/catalog/${id}`);
}
