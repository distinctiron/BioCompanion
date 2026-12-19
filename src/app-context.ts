import { cookies } from "next/headers";
import { readSettings, inFactory, type Settings } from "./settings";
import { openCheckDatabase, openPostgres, type Database } from "./db/database";
import { outsideServices, type OutsideServices } from "./services";
import { seedMedia } from "./check/seed-media";
import { media } from "./media";
import { checkNow } from "./check/clock";
import { people, type Person, type Role } from "./people";
import { SESSION_COOKIE, isHttps, openSession, sealSession, sessionCookieHeader } from "./session";

/** What every request stands on: the settings, the database and the outside services. */
export type App = { settings: Settings; db: Database; services: OutsideServices };

const globalCache = globalThis as unknown as { __bioApp?: Promise<App> };

export function app(): Promise<App> {
  globalCache.__bioApp ??= (async () => {
    const settings = readSettings();
    const db = settings.checkMode ? await openCheckDatabase() : await openPostgres(settings.databaseUrl!);
    const services = outsideServices(settings);
    if (settings.checkMode) await seedMedia(db, services.media, settings.sessionSecret);
    return { settings, db, services };
  })();
  globalCache.__bioApp.catch(() => (globalCache.__bioApp = undefined));
  return globalCache.__bioApp;
}

/**
 * Forgets the app, so the next call to app() reads the settings from the environment again.
 * Part of this module's interface for whoever changes the environment while running (the tests do).
 */
export function resetApp() {
  globalCache.__bioApp = undefined;
}

/** The signed-in person of a session cookie's value, if it is good. */
export async function personFromSession(cookieValue: string | undefined): Promise<Person | undefined> {
  const { settings, db } = await app();
  const id = openSession(cookieValue, settings.sessionSecret);
  return id ? people(db).byId(id) : undefined;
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
 * A redirect to a path on this app. The Location is the path alone, so the browser stays on
 * the address it asked: behind a proxy, or asked as 127.0.0.1, the request's own URL names
 * another host, and a session cookie set here would be left behind there.
 */
export function seeOther(path: string, headers: Record<string, string> = {}): Response {
  return new Response(null, { status: 303, headers: { ...headers, location: safeNext(path, "/") } });
}

/** A redirect that signs the person in. */
export async function signInResponse(req: Request, person: Person, next: string): Promise<Response> {
  const { settings } = await app();
  const cookie = sessionCookieHeader(sealSession(person.id, settings.sessionSecret), { https: isHttps(req), framed: inFactory(settings) });
  return seeOther(next, { "set-cookie": cookie });
}

/** A redirect to the sign-in page that signs the person out. */
export async function signOutResponse(req: Request): Promise<Response> {
  const { settings } = await app();
  const cookie = sessionCookieHeader("", { https: isHttps(req), framed: inFactory(settings), maxAge: 0 });
  return seeOther("/login", { "set-cookie": cookie });
}

export const notFound = () => new Response("Not found", { status: 404 });

/** The Visualization library over this app's database and media store. */
export async function library() {
  const { db, services, settings } = await app();
  return media(db, services.media, settings.sessionSecret, settings.checkMode ? checkNow : undefined);
}
