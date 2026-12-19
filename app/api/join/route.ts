import { app, jsonBody, signInJson, startPage } from "@/app-context";
import { joining, requestAddress, type SignUpForm } from "@/joining";

/** POST /api/join: SignUp makes a Student account with the Join code, signs them in and sends them to the Catalog. */
export async function POST(req: Request) {
  const form = (await jsonBody(req)) as Partial<SignUpForm>;
  const made = await joining((await app()).db).signUp(form as SignUpForm, requestAddress(req.headers));
  if (!made.ok) return Response.json({ error: made.error }, { status: made.error === "tooMany" ? 429 : 400 });
  return signInJson(req, made.person, startPage("Student"));
}
