import { app, notFound, safeNext, signInResponse, startPage } from "../app-context";
import { people, ROLES, type Role } from "../people";

/** GET /__check/sign-in?role=<Role>&next=<path>: signs in as the seeded person of that role. Check mode only. */
export async function checkSignIn(req: Request): Promise<Response> {
  const { settings, db } = await app().catch(() => ({ settings: { checkMode: false }, db: undefined }));
  if (!settings.checkMode || !db) return notFound();
  const url = new URL(req.url);
  const role = url.searchParams.get("role") as Role;
  if (!ROLES.includes(role)) return new Response(`Unknown role. Use one of: ${ROLES.join(", ")}`, { status: 400 });
  const person = await people(db).seeded(role);
  if (!person) return notFound();
  return signInResponse(req, person, safeNext(url.searchParams.get("next"), startPage(role)));
}
