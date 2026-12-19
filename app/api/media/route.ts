import { library } from "@/app-context";
import { teacherOrResponse } from "@/ui/access";

/**
 * POST /api/media {title, filename, size}: the Teacher asks to add a file to the Visualization
 * library. The answer says where the browser sends it (straight to the media store) or why not.
 */
export async function POST(req: Request) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const body = (await req.json().catch(() => ({}))) as { title?: unknown; filename?: unknown; size?: unknown };
  const started = await (await library()).startUpload({ title: String(body.title ?? ""), filename: String(body.filename ?? ""), size: Number(body.size) });
  return Response.json(started);
}
