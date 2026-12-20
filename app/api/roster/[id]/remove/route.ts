import { app, seeOther } from "@/app-context";
import { teacherOrResponse } from "@/ui/access";
import { roster } from "@/roster";

/**
 * POST /api/roster/:id/remove: the confirmed "Remove and delete account" on ClassRoster. The Teacher only
 * (a Student gets 403, nobody signed in 401); a Student who is not in the Class answers 404.
 */
export async function POST(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const { id } = await ctx.params;
  if ((await roster((await app()).db).remove(id)) === "not-found") return new Response("Not found", { status: 404 });
  return seeOther("/teacher/roster?removed=1");
}
