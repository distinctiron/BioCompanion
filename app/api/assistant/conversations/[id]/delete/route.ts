import { assistantStore, seeOther, signedInPerson } from "@/app-context";

/**
 * POST /api/assistant/conversations/<id>/delete: the confirmed Delete on Questions. Only the Student whose
 * Conversation it is may delete it; anyone else's (or a missing one) answers 404, as if it did not exist.
 */
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await signedInPerson();
  if (!me) return new Response("Sign in first", { status: 401 });
  if (me.role !== "Student") return new Response("Not found", { status: 404 });
  const { id } = await params;
  if (!(await (await assistantStore()).deleteConversation(me.id, id))) return new Response("Not found", { status: 404 });
  return seeOther("/questions?deleted=1");
}
