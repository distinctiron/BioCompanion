import { headers } from "next/headers";
import { jsonBody, notFound, studioStore } from "@/app-context";
import { studioOpen } from "@/studio";

export const maxDuration = 60;

/** POST /studio/api/mark {draftId, answer}: marks a Short answer tried in the student preview. Nothing is stored. Local only. */
export async function POST(req: Request) {
  if (!studioOpen(await headers())) return notFound();
  const body = await jsonBody(req);
  const marking = await (await studioStore()).markShortAnswer(String(body.draftId ?? ""), String(body.answer ?? ""));
  return Response.json(marking);
}
