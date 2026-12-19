import { accountStore, seeOther } from "@/app-context";
import { studentOrResponse } from "@/ui/student-route";

/** POST /api/account/name: the Student corrects their own name (MyAccount). */
export async function POST(req: Request) {
  const me = await studentOrResponse();
  if (me instanceof Response) return me;
  const form = await req.formData();
  const outcome = await (await accountStore()).rename(me.id, String(form.get("name") ?? ""));
  return seeOther(outcome === "saved" ? "/account?saved=name" : `/account?error=${outcome}`);
}
