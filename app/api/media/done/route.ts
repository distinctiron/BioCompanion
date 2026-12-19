import { library } from "@/app-context";
import { teacherOrResponse } from "@/ui/access";

/** POST /api/media/done {ticket}: the file is sent; the library checks it and records it, or refuses and removes it. */
export async function POST(req: Request) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const body = (await req.json().catch(() => ({}))) as { ticket?: unknown };
  return Response.json(await (await library()).finishUpload(String(body.ticket ?? "")));
}
