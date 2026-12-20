import { revalidatePath } from "next/cache";
import { jsonBody, exerciseStore } from "@/app-context";
import { parseSimulation } from "@/simulation";
import { teacherOrResponse } from "@/ui/access";

/** POST /api/catalog/exercises/:id/simulation {code, adjustable}: the Teacher saves the built Simulation into the Exercise's working copy. */
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const { id } = await ctx.params;
  const simulation = parseSimulation(await jsonBody(req));
  if (!simulation) return Response.json({ ok: false }, { status: 400 });
  const saved = await (await exerciseStore()).setSimulation(id, simulation);
  if (!saved) return Response.json({ ok: false }, { status: 404 });
  revalidatePath("/catalog", "layout");
  return Response.json({ ok: true });
}
