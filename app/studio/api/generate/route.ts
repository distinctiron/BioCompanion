import { headers } from "next/headers";
import { jsonBody, notFound, studioStore } from "@/app-context";
import { studioOpen } from "@/studio";

export const maxDuration = 60;

/** POST /studio/api/generate {kind, text, draftId?}: makes a draft, or changes one (which unapproves it). Local only. */
export async function POST(req: Request) {
  if (!studioOpen(await headers())) return notFound();
  const body = await jsonBody(req);
  const answer = await (await studioStore()).generate({ kind: body.kind, text: String(body.text ?? ""), draftId: typeof body.draftId === "string" ? body.draftId : undefined });
  return Response.json(answer);
}
