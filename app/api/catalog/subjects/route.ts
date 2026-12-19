import { app } from "@/app-context";
import { catalog } from "@/catalog";
import { teacherOrResponse } from "@/ui/access";

/** POST /api/catalog/subjects: the Teacher creates a Subject (Draft) with a free-text Level. */
export async function POST(req: Request) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const form = await req.formData();
  const c = catalog((await app()).db);
  const input = c.subjectInput({ title: form.get("title"), level: form.get("level") });
  if (!input) return new Response("A subject needs a title", { status: 400 });
  const s = await c.createSubject(input);
  return Response.redirect(new URL(`/teacher/catalog/${s.id}`, req.url), 303);
}
