import { assistantStore, jsonBody, signedInPerson } from "@/app-context";
import { serverLog } from "@/server/log";

/** The Assistant answers one message in less than a function's time limit, streamed so a long answer is not cut off. */
export const maxDuration = 60;

/**
 * POST /api/assistant {text, path, conversationId?}: a Student asks the Assistant. The answer streams back as
 * lines of JSON: {"type":"chunk","text"} pieces (and {"type":"restart"} when a failed try is begun again),
 * then one last line with the outcome: answered (with the Conversation's id), blocked (with its category),
 * unavailable, limit, busy, empty or not-found.
 */
export async function POST(req: Request) {
  const me = await signedInPerson();
  if (!me) return new Response("Sign in first", { status: 401 });
  if (me.role !== "Student") return new Response("Only a Student has the Assistant", { status: 403 });
  const body = await jsonBody(req);
  const text = typeof body.text === "string" ? body.text : "";
  const path = typeof body.path === "string" ? body.path : "/";
  const conversationId = typeof body.conversationId === "string" ? body.conversationId : undefined;
  const store = await assistantStore();
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (line: unknown) => controller.enqueue(encoder.encode(`${JSON.stringify(line)}\n`));
      try {
        const result = await store.ask(me.id, { text, path, conversationId }, {
          onChunk: (piece) => send({ type: "chunk", text: piece }),
          onRestart: () => send({ type: "restart" }),
        });
        send({ type: result.status, ...result });
      } catch (error) {
        serverLog().error("assistant", error);
        send({ type: "unavailable", reason: "ai-down" });
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
}
