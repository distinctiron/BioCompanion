import { personFromSession, signInCookie, siteOf, startPage, teacherAccountOf } from "./app-context";
import { readCookie } from "./cookies";
import { SESSION_COOKIE } from "./session";
import type { Refusal } from "./teacher-account";

/**
 * The HTTP side of the Teacher's passkeys. Every rule lives in the teacher-account module;
 * these only read the request and shape the answer.
 */
const json = (body: unknown, status = 200) => Response.json(body, { status });
const body = async (req: Request): Promise<Record<string, unknown>> => {
  try {
    const b = await req.json();
    return b && typeof b === "object" ? b : {};
  } catch {
    return {};
  }
};
/** How each refusal answers: a used or old link is gone (410); the rest are forbidden or bad. */
const REFUSAL_STATUS: Record<Refusal["reason"], number> = { "link-not-valid": 410, "not-allowed": 403, "not-verified": 400 };
const refused = (refusal: Refusal) => json({ error: refusal.reason }, REFUSAL_STATUS[refusal.reason]);
const signedIn = (req: Request) => personFromSession(readCookie(req.headers.get("cookie"), SESSION_COOKIE));

/** Who registers: the holder of a link, or else the signed-in person (only a Teacher is let through). */
async function registrant(req: Request, b: Record<string, unknown>) {
  if (typeof b.link === "string") return { link: b.link };
  const person = await signedIn(req);
  return person ? { person } : undefined;
}

/** POST /passkeys/sign-in/options */
export async function signInOptions(req: Request) {
  return json(await (await teacherAccountOf()).signInOptions(await siteOf(req)));
}

/** POST /passkeys/sign-in {response}: on a registered passkey, signs the Teacher in. */
export async function signIn(req: Request) {
  const b = await body(req);
  const result = await (await teacherAccountOf()).signIn(b.response as never, await siteOf(req));
  if (!result.ok) return json({ error: "passkeyNotRecognised" }, 401);
  const res = json({ next: startPage(result.person.role) });
  res.headers.set("set-cookie", await signInCookie(req, result.person, result.passkeyId));
  return res;
}

/** POST /passkeys/register/options {link?} */
export async function registrationOptions(req: Request) {
  const who = await registrant(req, await body(req));
  if (!who) return json({ error: "notAllowed" }, 403);
  const result = await (await teacherAccountOf()).registrationOptions(who, await siteOf(req));
  if (!result.ok) return refused(result);
  return json(result.options);
}

/** POST /passkeys/register {link?, response, name?}: keeps the new passkey. Signs nobody in. */
export async function register(req: Request) {
  const b = await body(req);
  const who = await registrant(req, b);
  if (!who) return json({ error: "notAllowed" }, 403);
  const name = typeof b.name === "string" ? b.name : undefined;
  const result = await (await teacherAccountOf()).register(who, b.response as never, await siteOf(req), name);
  if (!result.ok) return refused(result);
  return json({ ok: true });
}

/** POST /passkeys/recovery: emails the Teacher's address a recovery link, rate limited. */
export async function recovery(req: Request) {
  const result = await (await teacherAccountOf()).requestRecovery(await siteOf(req));
  return result === "sent" ? json({ ok: true }) : json({ error: "tooManyRecoveryRequests" }, 429);
}
