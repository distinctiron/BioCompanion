import { headers } from "next/headers";
import { jsonBody, notFound, studioStore } from "@/app-context";
import { studioOpen } from "@/studio";

/** POST /studio/api/approve {draftId, checked}: Approve draft, refused (409) unless the accuracy box is ticked. Local only. */
export async function POST(req: Request) {
  if (!studioOpen(await headers())) return notFound();
  const body = await jsonBody(req);
  const outcome = await (await studioStore()).approve(String(body.draftId ?? ""), body.checked === true);
  return Response.json({ outcome }, { status: outcome === "approved" ? 200 : outcome === "notChecked" ? 409 : 404 });
}
