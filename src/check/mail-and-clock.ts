import { app, moveCheckClock, notFound } from "../app-context";
import { Outbox } from "../server/outside/email";

/** The emails check mode has "sent", newest first; undefined outside check mode. */
export async function checkInbox() {
  const { settings, services } = await app().catch(() => ({ settings: { checkMode: false }, services: undefined }));
  if (!settings.checkMode || !(services?.email instanceof Outbox)) return undefined;
  return services.email.sent().reverse();
}

/** GET /__check/clock?minutes=<n>: moves the app's clock ahead, so tests can let time pass. Check mode only. */
export async function checkClock(req: Request): Promise<Response> {
  const { settings } = await app().catch(() => ({ settings: { checkMode: false } }));
  if (!settings.checkMode) return notFound();
  const minutes = Number(new URL(req.url).searchParams.get("minutes"));
  if (!Number.isFinite(minutes) || minutes <= 0) return new Response("Give minutes=<a number above 0>", { status: 400 });
  moveCheckClock(minutes * 60_000);
  return new Response(`The app's clock moved ${minutes} minutes ahead.`);
}
