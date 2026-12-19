import { exerciseStore } from "@/app-context";
import { refuseJob } from "@/server/job-access";

/** GET /api/jobs/mark-awaiting: the scheduled job that marks short answers left Awaiting marking, Guard first. */
export async function GET(req: Request) {
  const refused = await refuseJob(req);
  if (refused) return refused;
  return Response.json({ marked: await (await exerciseStore()).markAwaiting() });
}
