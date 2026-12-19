import { app, notFound, safeNext } from "../app-context";

/**
 * GET /__check/no-class?next=<path>: removes the seeded Class, so the Teacher can be seen
 * creating it on ClassSetup. Check mode only.
 */
export async function checkNoClass(req: Request): Promise<Response> {
  const { settings, db } = await app().catch(() => ({ settings: { checkMode: false }, db: undefined }));
  if (!settings.checkMode || !db) return notFound();
  await db.query("DELETE FROM class");
  const next = safeNext(new URL(req.url).searchParams.get("next"), "/teacher/class");
  return new Response(null, { status: 303, headers: { location: next } });
}
