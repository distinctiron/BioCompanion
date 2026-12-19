import { readSettings, inFactory, type Settings } from "./settings";
import { openCheckDatabase, openPostgres, type Database } from "./db/database";
import { outsideServices, type OutsideServices } from "./services";
import { people, type Person, type Role } from "./people";
import { SESSION_COOKIE, isHttps, openSession, readCookie, sealSession, sessionCookieHeader } from "./session";

/** What every request stands on: the settings, the database and the outside services. */
export type App = { settings: Settings; db: Database; services: OutsideServices };

const g = globalThis as unknown as { __bioApp?: Promise<App> };

export function app(): Promise<App> {
  g.__bioApp ??= (async () => {
    const settings = readSettings();
    const db = settings.checkMode ? await openCheckDatabase() : await openPostgres(settings.databaseUrl!);
    return { settings, db, services: outsideServices(settings) };
  })();
  g.__bioApp.catch(() => (g.__bioApp = undefined));
  return g.__bioApp;
}

/** Forgets the app so the next request reads the settings again (tests). */
export function resetApp() {
  g.__bioApp = undefined;
}

export async function personFromSession(cookieValue: string | undefined): Promise<Person | undefined> {
  const { settings, db } = await app();
  const id = openSession(cookieValue, settings.sessionSecret);
  return id ? people(db).byId(id) : undefined;
}

export async function currentPerson(req: Request): Promise<Person | undefined> {
  return personFromSession(readCookie(req.headers.get("cookie"), SESSION_COOKIE));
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

/** A redirect that signs the person in. */
export async function signInResponse(req: Request, person: Person, next: string): Promise<Response> {
  const { settings } = await app();
  const cookie = sessionCookieHeader(sealSession(person.id, settings.sessionSecret), { https: isHttps(req), framed: inFactory(settings) });
  return new Response(null, { status: 303, headers: { location: new URL(next, req.url).toString(), "set-cookie": cookie } });
}

export const notFound = () => new Response("Not found", { status: 404 });
