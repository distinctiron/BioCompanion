import { app } from "../app-context";

/**
 * Who may run a scheduled job (vercel.json crons): Vercel sends `Authorization: Bearer $CRON_SECRET`.
 * In check mode anyone may run it; without a CRON_SECRET anywhere else the path answers 404.
 * Returns the response to send instead, or undefined when the job may run.
 */
export async function refuseJob(req: Request): Promise<Response | undefined> {
  const { settings } = await app();
  if (settings.checkMode) return undefined;
  const secret = settings.cronSecret;
  if (!secret) return new Response("Not found", { status: 404 });
  if (req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Forbidden", { status: 403 });
  return undefined;
}
