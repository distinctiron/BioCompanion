import { openSigned, sealSigned } from "./signed";

/** The sign-in cookie: a person's id and expiry, signed with SESSION_SECRET. */
export const SESSION_COOKIE = "session";
const THIRTY_DAYS = 60 * 60 * 24 * 30;

export function sealSession(personId: string, secret: string, now = Date.now()): string {
  return sealSigned({ pid: personId, exp: Math.floor(now / 1000) + THIRTY_DAYS }, secret);
}

/** The signed-in person's id, when the cookie's signature holds and it has not run out. */
export function openSession(value: string | undefined, secret: string, now = Date.now()): string | undefined {
  const pid = openSigned(value, secret, now)?.pid;
  return typeof pid === "string" ? pid : undefined;
}

export function isHttps(req: Request): boolean {
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0].trim();
  return (proto ?? new URL(req.url).protocol.replace(":", "")) === "https";
}

/**
 * A Set-Cookie the app sets. Inside the factory's frame (framed) over HTTPS it is
 * SameSite=None; Secure; Partitioned so it holds in a frame on another site; otherwise
 * SameSite=Lax, and Secure over HTTPS.
 */
export function cookieHeader(name: string, value: string, opts: { path: string; maxAge: number; https: boolean; framed: boolean }): string {
  const parts = [`${name}=${value}`, `Path=${opts.path}`, "HttpOnly", `Max-Age=${opts.maxAge}`];
  if (opts.framed && opts.https) parts.push("SameSite=None", "Secure", "Partitioned");
  else {
    parts.push("SameSite=Lax");
    if (opts.https) parts.push("Secure");
  }
  return parts.join("; ");
}

/** The Set-Cookie for a session (see cookieHeader for when it holds in a frame). */
export function sessionCookieHeader(value: string, opts: { https: boolean; framed: boolean; maxAge?: number }): string {
  return cookieHeader(SESSION_COOKIE, value, { path: "/", maxAge: opts.maxAge ?? THIRTY_DAYS, https: opts.https, framed: opts.framed });
}
