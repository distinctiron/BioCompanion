import { accountStore } from "@/app-context";
import { studentOrResponse } from "@/ui/student-route";

/** GET /api/account/data: everything the app holds about the signed-in Student, as a JSON file to keep. */
export async function GET() {
  const me = await studentOrResponse();
  if (me instanceof Response) return me;
  const data = await (await accountStore()).download(me.id);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": 'attachment; filename="biology-companion-my-data.json"',
      "cache-control": "no-store",
    },
  });
}
