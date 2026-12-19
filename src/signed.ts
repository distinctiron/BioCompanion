import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * A signed token: base64url(JSON payload) "." base64url(HMAC-SHA256(key, the first part)).
 * The session cookie and the factory pass are both this shape.
 */
export type Signed = { exp: number } & Record<string, unknown>;

const base64url = (s: string | Buffer) => Buffer.from(s).toString("base64url");
const mac = (body: string, key: string) => createHmac("sha256", key).update(body).digest("base64url");

export function sealSigned(payload: Signed, key: string): string {
  const body = base64url(JSON.stringify(payload));
  return `${body}.${mac(body, key)}`;
}

/** The payload when the signature holds and `exp` (seconds since the epoch) has not passed; else undefined. */
export function openSigned(token: string | undefined, key: string, now = Date.now()): Signed | undefined {
  const [body, given, ...rest] = (token ?? "").split(".");
  if (!body || !given || rest.length) return undefined;
  const expected = Buffer.from(mac(body, key));
  const actual = Buffer.from(given);
  if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return undefined;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (!payload || typeof payload !== "object" || typeof payload.exp !== "number" || payload.exp * 1000 <= now) return undefined;
    return payload as Signed;
  } catch {
    return undefined;
  }
}
