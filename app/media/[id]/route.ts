import { library, notFound } from "@/app-context";

/** GET /media/:id?t=token: the file, while the link (made on a page the person could open) holds: 15 minutes. */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const { id } = await ctx.params;
  const file = await (await library()).open(id, new URL(req.url).searchParams.get("t") ?? undefined);
  if (!file) return notFound();
  return new Response(Buffer.from(file.data), {
    headers: { "content-type": file.contentType, "cache-control": "private, no-store", "x-content-type-options": "nosniff", "content-length": String(file.data.length) },
  });
}
