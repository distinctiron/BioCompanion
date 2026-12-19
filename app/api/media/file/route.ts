import { library } from "@/app-context";
import { MAX_BYTES } from "@/media";
import { teacherOrResponse } from "@/ui/access";

/** PUT /api/media/file: the stand-in media store's receiving end (check mode), for the file an upload ticket names. */
export async function PUT(req: Request) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  if (Number(req.headers.get("content-length") ?? 0) > MAX_BYTES) return new Response("Larger than 200 MB", { status: 413 });
  const ok = await (await library()).receive(req.headers.get("x-upload-ticket") ?? "", new Uint8Array(await req.arrayBuffer()));
  return new Response(null, { status: ok ? 204 : 400 });
}
