/**
 * POST /sign-in: a Student signs in with email and password.
 * Student accounts and passwords arrive with ticket 06; until then no email and password match.
 */
export async function POST() {
  return Response.json({ error: "wrongEmailOrPassword" }, { status: 401 });
}
