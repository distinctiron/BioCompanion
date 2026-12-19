import { createHmac, timingSafeEqual } from "node:crypto";

/** The sign-in cookie: a person's id and expiry, signed with SESSION_SECRET. */
export const SESSION_COOKIE = "session";
const THIRTY_DAYS = 60 * 60 * 24 * 30;

const b64 = (s: string | Buffer) => Buffer.from(s).toString("base64url");
const sign = (data: string, secret: string) => createHmac("sha256", secret).update(data).digest("base64url");

export function sealSession(personId: string, secret: string, now = Date.now()): string {
  const body = b64(JSON.stringify({ pid: personId, exp: Math.floor(now / 1000) + THIRTY_DAYS }));
  return `${body}.${sign(body, secret)}`;
}

export function openSession(value: string | undefined, secret: string, now = Date.now()): string | undefined {
  if (!value) return undefined;
  const [body, mac] = value.split(".");
  if (!body || !mac) return undefined;
  const expected = Buffer.from(sign(body, secret));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return undefined;
  try {
    const { pid, exp } = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (typeof pid !== "string" || typeof exp !== "number" || exp * 1000 < now) return undefined;
    return pid;
  } catch {
    return undefined;
  }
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
