import { cookies } from "next/headers";
import { readSettings, inFactory, type Settings } from "./settings";
import { openCheckDatabase, openPostgres, type Database } from "./db/database";
import { outsideServices, type OutsideServices } from "./services";
import { studio } from "./studio";
import { seedMedia } from "./check/seed-media";
import { media } from "./media";
import { checkNow } from "./check/clock";
import { people, type Person, type Role } from "./people";
import { roster } from "./roster";
import { SESSION_COOKIE, isHttps, openSession, sealSession, sessionCookieHeader } from "./session";
import { teacherAccount, type Site, type TeacherAccount } from "./teacher-account";
import { CHECK_TEACHER_EMAIL } from "./check/seed";
import { REQUEST_ORIGIN_HEADER } from "./request-origin";
import { serverLog } from "./server/log";
import { exercises } from "./exercises";
import { shortAnswerMarker } from "./marking";
import { assistant } from "./assistant";
import { simulationAssistant } from "./simulation-assistant";
import { myAccount } from "./my-account";
import { curriculumAssistant } from "./curriculum-assistant";

/** What every request stands on: the settings, the database and the outside services. */
export type App = { settings: Settings; db: Database; services: OutsideServices };

const globalCache = globalThis as unknown as { __bioApp?: Promise<App>; __bioFirstStart?: Promise<void>; __bioClockOffset?: number };

/**
 * The app's clock. Only the check clock (/__check/clock, check mode only) ever moves it ahead,
 * so the end-to-end tests can let 30 minutes pass.
 */
export function now(): Date {
  return new Date(Date.now() + (globalCache.__bioClockOffset ?? 0));
}
export function moveCheckClock(ms: number) {
  globalCache.__bioClockOffset = (globalCache.__bioClockOffset ?? 0) + ms;
}

/** The one Teacher account: passkeys, setup and recovery links. */
export async function teacherAccountOf(): Promise<TeacherAccount> {
  const { settings, db, services } = await app();
  return teacherAccount({ db, email: services.email, teacherEmail: settings.teacherEmail ?? CHECK_TEACHER_EMAIL, now });
}

/**
 * Where the app is reached: APP_URL when set, else the request's own address (its URL in a route,
 * the address proxy.ts stamps in a page). Links emailed to the Teacher are built from it and passkeys
 * are bound to it, so its host never comes from a Host or X-Forwarded-Host header a client can send.
 * Without APP_URL its scheme can: under `next start` Next builds the request URL's protocol from the
 * client's X-Forwarded-Proto. Set APP_URL wherever the address must not move at all.
 */
export async function siteOf(req: Request | Headers): Promise<Site> {
  const { settings } = await app();
  if (settings.appUrl) return { origin: new URL(settings.appUrl).origin };
  const own = req instanceof Request ? req.url : req.get(REQUEST_ORIGIN_HEADER);
  if (!own) throw new Error(`The request carries no ${REQUEST_ORIGIN_HEADER}: is proxy.ts running?`);
  return { origin: new URL(own).origin };
}

/** The Exercises, with short answers marked by the AI behind the Guard. */
export async function exerciseStore() {
  const { db, services } = await app();
  return exercises(db, shortAnswerMarker(services.ai));
}

/** The Simulation assistant, over the Guarded AI. */
/** The generation studio (Milestone 1), over the Guarded AI. Who reaches it is decided by studioOpen. */
export async function studioStore() {
  const { db, services } = await app();
  return studio(db, services.ai);
}

export async function simulationAssistantStore() {
  return simulationAssistant((await app()).services.ai);
}

/** The Assistant, over the Guarded AI. */
export async function assistantStore() {
  const { db, services } = await app();
  return assistant(db, services.ai, now);
}

/** My account: a Student's own profile, data download and deletion, and the retention job. */
export async function accountStore() {
  const { db, services } = await app();
  return myAccount(db, services.email, now);
}

/** The curriculum assistant, over the Guarded AI. */
export async function curriculumStore() {
  const { db, services } = await app();
  return curriculumAssistant(db, services.ai, now);
}

export function app(): Promise<App> {
  globalCache.__bioApp ??= (async () => {
    const settings = readSettings();
    const db = settings.checkMode ? await openCheckDatabase() : await openPostgres(settings.databaseUrl!);
    const services = outsideServices(settings, { db });
    if (settings.checkMode) await seedMedia(db, services.media, settings.sessionSecret);
    return { settings, db, services };
  })();
  globalCache.__bioApp.catch(() => (globalCache.__bioApp = undefined));
  return globalCache.__bioApp;
}

/**
 * On first start the Teacher is emailed a link, on this site, to register the first passkey.
 * instrumentation.ts runs it as the server starts when APP_URL says where the app is. Without
 * APP_URL the app learns its address only from a request, so the first visit to Login runs it: a
 * gap in the spec, which asks for the email "on first start" but lets APP_URL be unset. It runs
 * once per server. It never fails its caller: when the email could not be sent, that is logged
 * (only where, and the error's kind) and the next call (the next visit to Login) tries again.
 */
export function firstStart(site: Site): Promise<void> {
  globalCache.__bioFirstStart ??= teacherAccountOf()
    .then((account) => account.firstStart(site))
    .catch((e) => {
      globalCache.__bioFirstStart = undefined;
      serverLog().error("first-start", e);
    });
  return globalCache.__bioFirstStart;
}

/**
 * Forgets the app, so the next call to app() reads the settings from the environment again
 * (and first start runs again). Part of this module's interface for whoever changes the
 * environment while running (the tests do).
 */
export function resetApp() {
  globalCache.__bioApp = undefined;
  globalCache.__bioFirstStart = undefined;
}

/**
 * The signed-in person of a session cookie's value, if it is good. A Teacher's session holds only
 * while the passkey it was signed in with is still registered; a Teacher session with no passkey
 * is one the check sign-in or the factory pass made, and holds only inside the factory.
 */
export async function personFromSession(cookieValue: string | undefined): Promise<Person | undefined> {
  const { settings, db } = await app();
  const session = openSession(cookieValue, settings.sessionSecret, now().getTime());
  if (!session) return undefined;
  const person = await people(db).byId(session.personId);
  if (person?.role !== "Teacher") return person;
  if (!session.passkeyId) return inFactory(settings) ? person : undefined;
  return (await (await teacherAccountOf()).sessionHolds(person.id, session.passkeyId)) ? person : undefined;
}

/** The signed-in person of the request a page or action is rendering, if any. */
export async function signedInPerson(): Promise<Person | undefined> {
  return personFromSession((await cookies()).get(SESSION_COOKIE)?.value);
}

/** Where each role lands after signing in. */
export function startPage(role: Role): string {
  return role === "Teacher" ? "/teacher/catalog" : "/catalog";
}

/** A path on this app only; anything else falls back. */
export function safeNext(next: string | null, fallback: string): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}

/**
 * The Set-Cookie that signs the person in (a Teacher, with the passkey used). With `forFrame`
 * (the factory pass, which only ever signs someone in inside the factory's frame) it is
 * SameSite=None; Secure; Partitioned whatever the request came over, so it holds in a frame on
 * another site (browsers keep a Secure cookie on http://localhost too).
 */
export async function signInCookie(req: Request, person: Person, passkeyId?: string, opts: { remember?: boolean; forFrame?: boolean } = {}): Promise<string> {
  const { settings, db } = await app();
  await roster(db).markActive(person.id, now());
  const value = sealSession({ personId: person.id, passkeyId }, settings.sessionSecret, now().getTime());
  const forFrame = opts.forFrame === true;
  return sessionCookieHeader(value, { https: forFrame || isHttps(req), framed: forFrame || inFactory(settings), session: opts.remember === false });
}

/**
 * A redirect to a path on this app. The Location is the path alone, so the browser stays on
 * the address it asked: behind a proxy, or asked as 127.0.0.1, the request's own URL names
 * another host, and a session cookie set here would be left behind there.
 */
export function seeOther(path: string, headers: Record<string, string> = {}): Response {
  return new Response(null, { status: 303, headers: { ...headers, location: safeNext(path, "/") } });
}

/** A redirect that signs the person in, to `next` (a path on this app, see safeNext) or else their start page. */
export async function signInResponse(req: Request, person: Person, next: string, opts: { forFrame?: boolean } = {}): Promise<Response> {
  const cookie = await signInCookie(req, person, undefined, opts);
  return seeOther(safeNext(next, startPage(person.role)), { "set-cookie": cookie });
}

/**
 * A redirect to `path` (the sign-in page) that signs the person out. Inside the factory the
 * session cookie may be the frame's (Partitioned, see signInCookie) or a plain one, and a browser
 * keeps the two apart, so both are cleared.
 */
export async function signOutResponse(req: Request, path = "/login"): Promise<Response> {
  const { settings } = await app();
  const https = isHttps(req);
  const res = seeOther(path);
  res.headers.append("set-cookie", sessionCookieHeader("", { https, framed: inFactory(settings), maxAge: 0 }));
  if (inFactory(settings) && !https) res.headers.append("set-cookie", sessionCookieHeader("", { https: true, framed: true, maxAge: 0 }));
  return res;
}

export const notFound = () => new Response("Not found", { status: 404 });

/** The Visualization library over this app's database and media store. */
export async function library() {
  const { db, services, settings } = await app();
  return media(db, services.media, settings.sessionSecret, settings.checkMode ? checkNow : undefined);
}

/** For a form that posts with fetch: signs the person in and answers where to go next. */
export async function signInJson(req: Request, person: Person, next: string, opts: { remember?: boolean } = {}): Promise<Response> {
  const cookie = await signInCookie(req, person, undefined, opts);
  return Response.json({ next: safeNext(next, "/") }, { headers: { "set-cookie": cookie } });
}

/** This app's own address: APP_URL when set, else the request's. */
export function appOrigin(settings: { appUrl?: string }, headers: Headers): string {
  return settings.appUrl ?? `${headers.get("x-forwarded-proto")?.split(",")[0].trim() ?? "http"}://${headers.get("host")}`;
}

/** A JSON request body as an object; an empty object when it is not one. */
export async function jsonBody(req: Request): Promise<Record<string, unknown>> {
  const body = await req.json().catch(() => ({}));
  return body && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>) : {};
}
