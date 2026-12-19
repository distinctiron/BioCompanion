import { accountStore } from "@/app-context";
import { refuseJob } from "@/server/job-access";

/**
 * GET /api/jobs/account-retention: the daily scheduled job that removes what deleted accounts left
 * (their Attempts and Flags), warns Students whose account has been unused for 11 months, and deletes
 * accounts unused for 12 months once the warning is a month old.
 */
export async function GET(req: Request) {
  const refused = await refuseJob(req);
  if (refused) return refused;
  return Response.json(await (await accountStore()).runRetention());
}
