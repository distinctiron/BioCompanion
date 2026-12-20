import { jsonBody, simulationAssistantStore } from "@/app-context";
import { teacherOrResponse } from "@/ui/access";
import { serverLog } from "@/server/log";

/** The Simulation assistant answers in less than a function's time limit, streamed so a long reply is not cut off. */
export const maxDuration = 60;

/**
 * POST /api/simulation-assistant {text, current?}: the Teacher describes a Simulation, or asks for a change to
 * `current`. The reply streams back as lines of JSON: {"type":"chunk","text"} pieces (and {"type":"restart"}
 * when a failed try is begun again), then one last line with the outcome: answered (with the reply and the
 * simulation), blocked (with its category), unavailable, unusable or empty.
 */
export async function POST(req: Request) {
  const me = await teacherOrResponse();
  if (me instanceof Response) return me;
  const body = await jsonBody(req);
  const text = typeof body.text === "string" ? body.text : "";
  const assistant = await simulationAssistantStore();
  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (line: unknown) => controller.enqueue(encoder.encode(`${JSON.stringify(line)}\n`));
      try {
        const result = await assistant.ask({ text, current: body.current as never }, { onChunk: (piece) => send({ type: "chunk", text: piece }), onRestart: () => send({ type: "restart" }) });
        send({ type: result.status, ...result });
      } catch (error) {
        serverLog().error("simulation-assistant", error);
        send({ type: "unavailable", status: "unavailable", reason: "ai-down" });
      }
      controller.close();
    },
  });
  return new Response(stream, { headers: { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store" } });
}
