import { app } from "@/app-context";
import { catalog } from "@/catalog";
import { teacherOrResponse } from "@/ui/access";

/** POST /api/catalog/subjects: the Teacher creates a Subject (Draft) with a free-text Level. */
export async function POST(req: Request) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const form = await req.formData();
  const title = String(form.get("title") ?? "").trim();
  if (!title) return new Response("A subject needs a title", { status: 400 });
  const s = await catalog((await app()).db).createSubject({ title, level: String(form.get("level") ?? "") });
  return Response.redirect(new URL(`/teacher/catalog/${s.id}`, req.url), 303);
}
