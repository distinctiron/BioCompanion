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
 * A Set-Cookie the app sets. Inside the factory's frame (framed) over HTTPS it is
 * SameSite=None; Secure; Partitioned so it holds in a frame on another site; otherwise
 * SameSite=Lax, and Secure over HTTPS. Without maxAge it has no Max-Age, so it ends when
 * the browser closes.
 */
export function cookieHeader(name: string, value: string, opts: { path: string; maxAge?: number; https: boolean; framed: boolean }): string {
  const parts = [`${name}=${value}`, `Path=${opts.path}`, "HttpOnly"];
  if (opts.maxAge !== undefined) parts.push(`Max-Age=${opts.maxAge}`);
  if (opts.framed && opts.https) parts.push("SameSite=None", "Secure", "Partitioned");
  else {
    parts.push("SameSite=Lax");
    if (opts.https) parts.push("Secure");
  }
  return parts.join("; ");
}

/**
 * The Set-Cookie for a session (see cookieHeader for when it holds in a frame). With
 * `session` it has no Max-Age, so it ends when the browser closes (no "Remember me").
 */
export function sessionCookieHeader(value: string, opts: { https: boolean; framed: boolean; maxAge?: number; session?: boolean }): string {
  return cookieHeader(SESSION_COOKIE, value, { path: "/", maxAge: opts.session ? undefined : opts.maxAge ?? THIRTY_DAYS, https: opts.https, framed: opts.framed });
}
