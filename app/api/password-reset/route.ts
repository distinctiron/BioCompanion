import { app, appOrigin, jsonBody } from "@/app-context";
import { studentAccounts } from "@/student-accounts";

/** POST /api/password-reset: emails a reset link when a Student has this email. The answer is the same either way. */
export async function POST(req: Request) {
  const { email } = await jsonBody(req);
  if (typeof email !== "string" || !email.trim()) return Response.json({ error: "typeEmailFirst" }, { status: 400 });
  const { db, services, settings } = await app();
  await studentAccounts(db, services.email).requestReset(email, appOrigin(settings, req.headers));
  return Response.json({ sent: true });
}
