import { accountStore, seeOther, signOutResponse } from "@/app-context";
import { studentOrResponse } from "@/ui/student-route";

/**
 * POST /api/account/delete: the confirmed Delete account on MyAccount. Nothing happens unless
 * DELETE was typed; then the account is deleted, the Student is signed out and lands on Login.
 */
export async function POST(req: Request) {
  const me = await studentOrResponse();
  if (me instanceof Response) return me;
  const form = await req.formData();
  if ((await (await accountStore()).deleteAccount(me.id, String(form.get("confirm") ?? ""))) !== "deleted") return seeOther("/account?delete=1&error=confirm");
  return signOutResponse(req, "/login?deleted=1");
}
