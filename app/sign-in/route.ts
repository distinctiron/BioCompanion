import { app, jsonBody, signInJson, startPage } from "@/app-context";
import { studentAccounts } from "@/student-accounts";

/** POST /sign-in: a Student signs in with email and password. The Teacher has no password. */
export async function POST(req: Request) {
  const { email, password, remember } = await jsonBody(req);
  const { db, services } = await app();
  const person = await studentAccounts(db, services.email).signIn(String(email ?? ""), String(password ?? ""));
  if (!person) return Response.json({ error: "wrongEmailOrPassword" }, { status: 401 });
  return signInJson(req, person, startPage(person.role), { remember: remember === true });
}
