import { app, exerciseStore } from "@/app-context";

/**
 * GET /api/jobs/mark-awaiting: the scheduled job (vercel.json crons) that marks short answers left
 * Awaiting marking, Guard first. Vercel sends `Authorization: Bearer $CRON_SECRET`; in check mode
 * anyone may run it, and without a CRON_SECRET anywhere else the path answers 404.
 */
export async function GET(req: Request) {
  const { settings } = await app();
  if (!settings.checkMode) {
    const secret = process.env.CRON_SECRET;
    if (!secret) return new Response("Not found", { status: 404 });
    if (req.headers.get("authorization") !== `Bearer ${secret}`) return new Response("Forbidden", { status: 403 });
  }
  return Response.json({ marked: await (await exerciseStore()).markAwaiting() });
}
