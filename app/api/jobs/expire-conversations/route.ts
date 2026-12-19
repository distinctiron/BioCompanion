import { assistantStore } from "@/app-context";
import { refuseJob } from "@/server/job-access";

/** GET /api/jobs/expire-conversations: the daily scheduled job that deletes Conversations 12 months after they took place. */
export async function GET(req: Request) {
  const refused = await refuseJob(req);
  if (refused) return refused;
  return Response.json({ deleted: await (await assistantStore()).expireConversations() });
}
