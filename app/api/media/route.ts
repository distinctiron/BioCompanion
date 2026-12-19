import { library, seeOther } from "@/app-context";
import { teacherOrResponse } from "@/ui/access";

/** POST /api/media: the Teacher uploads a file with a title into the Visualization library. */
export async function POST(req: Request) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File) || file.size === 0) return seeOther("/teacher/media?problem=file");
  const result = await (await library()).upload({
    title: String(form.get("title") ?? ""),
    filename: file.name,
    data: new Uint8Array(await file.arrayBuffer()),
  });
  return seeOther(result.ok ? "/teacher/media?uploaded=1" : `/teacher/media?problem=${result.problem}`);
}
