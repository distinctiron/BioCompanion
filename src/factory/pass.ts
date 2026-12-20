import { app, notFound, safeNext, signInResponse, startPage } from "../app-context";
import { people, ROLES, type Role } from "../people";
import { openSigned } from "../signed";

type Pass = { email: string; name: string; role: Role; exp: number };

function readPass(pass: string, key: string, now: number): Pass | undefined {
  const payload = openSigned(pass, key, now);
  if (!payload) return undefined;
  const { email, name, role, exp } = payload;
  if (typeof email !== "string" || !email.includes("@") || !ROLES.includes(role as Role)) return undefined;
  return { email, name: typeof name === "string" && name ? name : email, role: role as Role, exp };
}

/** GET /__factory/pass?pass=<pass>&next=<path>: the factory signs a person in on a preview. */
export async function factoryPass(req: Request): Promise<Response> {
  const { settings, db } = await app();
  if (!settings.factoryPassKey) return notFound();
  const url = new URL(req.url);
  const pass = readPass(url.searchParams.get("pass") ?? "", settings.factoryPassKey, Date.now());
  if (!pass) return new Response("This pass is not valid or has run out", { status: 403 });
  const peopleStore = people(db);
  let person = await peopleStore.findOrCreate(pass);
  if (person.role !== pass.role) person = await peopleStore.setRole(person.id, pass.role);
  // The pass is how a person signs in inside the factory's frame, on another site: its cookie is always for the frame.
  return signInResponse(req, person, safeNext(url.searchParams.get("next"), startPage(person.role)), { forFrame: true });
}
