import { app, notFound } from "../app-context";

const state = globalThis as unknown as { __checkClockAheadMs?: number };

/** The time in check mode: the real time, moved ahead by /__check/clock. */
export function checkNow(): number {
  return Date.now() + (state.__checkClockAheadMs ?? 0);
}

/**
 * GET /__check/clock?ahead=<minutes>: moves check mode's clock that many minutes ahead of the
 * real time (0 puts it back), so a test can see a link run out without waiting. Check mode only.
 */
export async function checkClock(req: Request): Promise<Response> {
  const { settings } = await app().catch(() => ({ settings: { checkMode: false } }));
  if (!settings.checkMode) return notFound();
  const ahead = Number(new URL(req.url).searchParams.get("ahead"));
  if (!Number.isFinite(ahead) || ahead < 0) return new Response("ahead must be a number of minutes, 0 or more", { status: 400 });
  state.__checkClockAheadMs = ahead * 60_000;
  return new Response(`The check clock is ${ahead} minutes ahead.`, { status: 200, headers: { "content-type": "text/plain" } });
}
