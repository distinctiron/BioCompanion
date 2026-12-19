import { setCheckAhead } from "./clock";
import { app, moveCheckClock, notFound } from "../app-context";

/** The emails check mode has "sent", newest first; undefined outside check mode. */
export async function checkInbox() {
  const { settings, services } = await app().catch(() => ({ settings: { checkMode: false }, services: undefined }));
  if (!settings.checkMode || !services?.checkMail) return undefined;
  return services.checkMail().reverse();
}

/** GET /__check/clock?minutes=<n> moves the clock on; ?ahead=<n> sets it n minutes ahead (0 resets). So tests can let time pass. Check mode only. */
export async function checkClock(req: Request): Promise<Response> {
  const { settings } = await app().catch(() => ({ settings: { checkMode: false } }));
  if (!settings.checkMode) return notFound();
  const params = new URL(req.url).searchParams;
  if (params.has("ahead")) {
    const ahead = Number(params.get("ahead"));
    if (!Number.isFinite(ahead) || ahead < 0) return new Response("ahead must be a number of minutes, 0 or more", { status: 400 });
    setCheckAhead(ahead);
    return new Response(`The check clock is ${ahead} minutes ahead.`, { headers: { "content-type": "text/plain" } });
  }
  const minutes = Number(params.get("minutes"));
  if (!Number.isFinite(minutes) || minutes <= 0) return new Response("Give minutes=<a number above 0>", { status: 400 });
  moveCheckClock(minutes * 60_000);
  return new Response(`The app's clock moved ${minutes} minutes ahead.`);
}
