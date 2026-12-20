import { headers } from "next/headers";
import { jsonBody, notFound, studioStore } from "@/app-context";
import { studioOpen } from "@/studio";

/** POST /studio/api/feedback {draftId, rating, text}: the Teacher's rating of a draft and what should change. Local only. */
export async function POST(req: Request) {
  if (!studioOpen(await headers())) return notFound();
  const body = await jsonBody(req);
  const outcome = await (await studioStore()).feedback(String(body.draftId ?? ""), body.rating, body.text);
  return Response.json({ outcome }, { status: outcome === "saved" ? 200 : outcome === "invalid" ? 400 : 404 });
}
