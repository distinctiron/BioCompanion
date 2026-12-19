import { curriculumStore, jsonBody, signedInPerson } from "@/app-context";
import { serverLog } from "@/server/log";

/** The curriculum assistant answers in less than a function's time limit. */
export const maxDuration = 60;

/** POST /api/curriculum/insights {text, subject?}: the Teacher asks the curriculum assistant about the Questions. Nothing is stored. */
export async function POST(req: Request) {
  const me = await signedInPerson();
  if (!me) return new Response("Sign in first", { status: 401 });
  if (me.role !== "Teacher") return new Response("Only the Teacher has the curriculum assistant", { status: 403 });
  const body = await jsonBody(req);
  try {
    const result = await (await curriculumStore()).insights(typeof body.text === "string" ? body.text : "", { subjectId: typeof body.subject === "string" ? body.subject : undefined });
    return Response.json(result, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    serverLog().error("curriculum-insights", error);
    return Response.json({ status: "unavailable", reason: "ai-down" });
  }
}
