import { app, jsonBody, signInJson, startPage } from "@/app-context";
import { studentAccounts } from "@/student-accounts";

/** POST /api/password-reset/new: sets the new password with a reset link's token, and signs the Student in. */
export async function POST(req: Request) {
  const { token, password } = await jsonBody(req);
  const { db, services } = await app();
  const done = await studentAccounts(db, services.email).resetPassword(String(token ?? ""), String(password ?? ""));
  if (!done.ok) return Response.json({ error: done.error }, { status: 400 });
  return signInJson(req, done.person, startPage("Student"));
}
