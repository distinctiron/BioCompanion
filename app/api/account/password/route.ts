import { accountStore, seeOther } from "@/app-context";
import { studentOrResponse } from "@/ui/student-route";

/** POST /api/account/password: the Student changes their password, with the current one (MyAccount). */
export async function POST(req: Request) {
  const me = await studentOrResponse();
  if (me instanceof Response) return me;
  const form = await req.formData();
  const outcome = await (await accountStore()).changePassword(me.id, String(form.get("current") ?? ""), String(form.get("password") ?? ""));
  return seeOther(outcome === "saved" ? "/account?saved=password" : `/account?error=${outcome}`);
}
