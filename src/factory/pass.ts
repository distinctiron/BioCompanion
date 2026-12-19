import { createHmac, timingSafeEqual } from "node:crypto";
import { app, notFound, safeNext, signInResponse, startPage } from "../app-context";
import { people, ROLES, type Role } from "../people";

type Pass = { email: string; name: string; role: Role; exp: number };

function readPass(pass: string, key: string, now: number): Pass | undefined {
  const [body, mac] = pass.split(".");
  if (!body || !mac) return undefined;
  const expected = Buffer.from(createHmac("sha256", key).update(body).digest("base64url"));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return undefined;
  try {
    const p = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
    if (typeof p.email !== "string" || !p.email.includes("@") || typeof p.exp !== "number" || !ROLES.includes(p.role)) return undefined;
    if (p.exp * 1000 <= now) return undefined;
    return { email: p.email, name: typeof p.name === "string" && p.name ? p.name : p.email, role: p.role, exp: p.exp };
  } catch {
    return undefined;
  }
}

/** GET /__factory/pass?pass=<pass>&next=<path>: the factory signs a person in on a preview. */
export async function factoryPass(req: Request): Promise<Response> {
  const { settings, db } = await app();
  if (!settings.factoryPassKey) return notFound();
  const url = new URL(req.url);
  const pass = readPass(url.searchParams.get("pass") ?? "", settings.factoryPassKey, Date.now());
  if (!pass) return new Response("This pass is not valid or has run out", { status: 403 });
  const ppl = people(db);
  let person = await ppl.findOrCreate(pass);
  if (person.role !== pass.role) person = await ppl.setRole(person.id, pass.role);
  return signInResponse(req, person, safeNext(url.searchParams.get("next"), startPage(person.role)));
}
