import { curriculumStore, seeOther } from "@/app-context";
import { teacherOrResponse } from "@/ui/access";
import { serverLog } from "@/server/log";

export const maxDuration = 60;

/**
 * POST /api/curriculum/draft (form: subject, theme): the curriculum assistant drafts a Lesson from that group of Questions
 * as a Draft; the Teacher lands in the catalog editor at it. Never publishes.
 */
export async function POST(req: Request) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const form = await req.formData();
  const text = (k: string) => { const v = form.get(k); return typeof v === "string" ? v : ""; };
  try {
    const result = await (await curriculumStore()).draftLesson(text("subject"), text("theme"));
    if (result.status === "drafted") return seeOther(`/teacher/catalog/${result.subjectId}#lesson-${result.lessonId}`);
    return seeOther(`/teacher/questions?draft=${result.status}`);
  } catch (error) {
    serverLog().error("curriculum-draft", error);
    return seeOther("/teacher/questions?draft=unavailable");
  }
}
