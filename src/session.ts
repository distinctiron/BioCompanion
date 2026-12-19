import { openSigned, sealSigned } from "./signed";

/**
 * The sign-in cookie: a person's id, the passkey a Teacher signed in with (if any) and the
 * expiry, signed with SESSION_SECRET.
 */
export const SESSION_COOKIE = "session";
const THIRTY_DAYS = 60 * 60 * 24 * 30;

export type Session = { personId: string; passkeyId?: string };

export function sealSession(session: Session, secret: string, now = Date.now()): string {
  const payload = { pid: session.personId, exp: Math.floor(now / 1000) + THIRTY_DAYS };
  return sealSigned(session.passkeyId ? { ...payload, pk: session.passkeyId } : payload, secret);
}

/** The session, when the cookie's signature holds and it has not run out. */
export function openSession(value: string | undefined, secret: string, now = Date.now()): Session | undefined {
  const payload = openSigned(value, secret, now);
  if (typeof payload?.pid !== "string") return undefined;
  return typeof payload.pk === "string" ? { personId: payload.pid, passkeyId: payload.pk } : { personId: payload.pid };
}

export function isHttps(req: Request): boolean {
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  return (proto ?? new URL(req.url).protocol.replace(":", "")) === "https";
}

/**
 * The Set-Cookie for a session. Inside the factory's frame (framed) over HTTPS it is
 * SameSite=None; Secure; Partitioned so signing in holds in a frame on another site.
 * With `session` it has no Max-Age, so it ends when the browser closes.
 */
export function sessionCookieHeader(value: string, opts: { https: boolean; framed: boolean; maxAge?: number; session?: boolean }): string {
  const parts = [`${SESSION_COOKIE}=${value}`, "Path=/", "HttpOnly"];
  // A session cookie (no "Remember me") ends when the browser closes.
  if (!opts.session) parts.push(`Max-Age=${opts.maxAge ?? THIRTY_DAYS}`);
  if (opts.framed && opts.https) parts.push("SameSite=None", "Secure", "Partitioned");
  else {
    parts.push("SameSite=Lax");
    if (opts.https) parts.push("Secure");
  }
  return parts.join("; ");
}

