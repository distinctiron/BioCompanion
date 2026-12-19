import { revalidatePath } from "next/cache";
import { library, seeOther } from "@/app-context";
import { teacherOrResponse } from "@/ui/access";

/** POST /api/media/:id/delete: the Teacher's confirmation on MediaUpload. Takes the Visualization out of every Lesson and the library. */
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const { id } = await ctx.params;
  const gone = await (await library()).remove(id);
  if (!gone) return new Response("Not found", { status: 404 });
  revalidatePath("/catalog", "layout");
  return seeOther("/teacher/media?deleted=1");
}
