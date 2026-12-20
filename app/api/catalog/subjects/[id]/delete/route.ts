import { revalidatePath } from "next/cache";
import { app, seeOther } from "@/app-context";
import { catalog } from "@/catalog";
import { teacherOrResponse } from "@/ui/access";

/** POST /api/catalog/subjects/:id/delete: the confirmed delete from CatalogEditor; back to the list of Subjects. */
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const { id } = await ctx.params;
  if (!(await catalog((await app()).db).remove(id))) return new Response("Not found", { status: 404 });
  revalidatePath("/catalog", "layout");
  revalidatePath("/progress");
  return seeOther("/teacher/catalog?deleted=subject");
}
