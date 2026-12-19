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
 * The Set-Cookie for a session. Inside the factory's frame (framed) over HTTPS it is
 * SameSite=None; Secure; Partitioned so signing in holds in a frame on another site.
 */
export function sessionCookieHeader(value: string, opts: { https: boolean; framed: boolean; maxAge?: number }): string {
  const parts = [`${SESSION_COOKIE}=${value}`, "Path=/", "HttpOnly", `Max-Age=${opts.maxAge ?? THIRTY_DAYS}`];
  if (opts.framed && opts.https) parts.push("SameSite=None", "Secure", "Partitioned");
  else {
    parts.push("SameSite=Lax");
    if (opts.https) parts.push("Secure");
  }
  return parts.join("; ");
}

export function readCookie(header: string | null, name: string): string | undefined {
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return v.join("=");
  }
  return undefined;
}
