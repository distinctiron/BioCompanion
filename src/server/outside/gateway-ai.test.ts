import { describe, expect, it, vi } from "vitest";
import { APICallError, simulateReadableStream } from "ai";
import { MockLanguageModelV2 } from "ai/test";
import type { LanguageModelV2StreamPart } from "@ai-sdk/provider";

let model: MockLanguageModelV2;
vi.mock("ai", async (original) => ({ ...(await original<typeof import("ai")>()), createGateway: () => () => model }));
const { GatewayAi } = await import("./gateway-ai");
const { AiFailure } = await import("./ai");

const prompt = { system: "Be brief.", messages: [{ role: "user" as const, content: "What is osmosis?" }] };
const usage = { inputTokens: 1, outputTokens: 1, totalTokens: 2 };
const streaming = (chunks: LanguageModelV2StreamPart[]) =>
  new MockLanguageModelV2({ doStream: async () => ({ stream: simulateReadableStream({ chunks }) }) });
const text = (delta: string): LanguageModelV2StreamPart => ({ type: "text-delta", id: "t", delta });

async function streamed() {
  const pieces: string[] = [];
  try {
    return { text: await new GatewayAi(undefined).complete(prompt, "assistant", (p) => pieces.push(p)), pieces };
  } catch (error) {
    return { error, pieces };
  }
}

describe("the gateway's streamed answer", () => {
  it("hands on each piece and returns the whole answer", async () => {
    model = streaming([{ type: "text-start", id: "t" }, text("Osmosis "), text("is diffusion."), { type: "text-end", id: "t" }, { type: "finish", finishReason: "stop", usage }]);
    const r = await streamed();
    expect(r).toEqual({ text: "Osmosis is diffusion.", pieces: ["Osmosis ", "is diffusion."] });
  });

  it("fails, rather than answering half, when the stream breaks partway", async () => {
    model = streaming([{ type: "text-start", id: "t" }, text("Hel"), { type: "error", error: new Error("connection reset") }]);
    const r = await streamed();
    expect(r.pieces).toEqual(["Hel"]);
    expect(r.error).toBeInstanceOf(AiFailure);
    expect((r.error as InstanceType<typeof AiFailure>).kind).toBe("unavailable");
  });

  it("says the spending limit is reached when the stream is refused with 402", async () => {
    model = new MockLanguageModelV2({
      doStream: async () => {
        throw new APICallError({ message: "Payment required", url: "https://gateway", requestBodyValues: {}, statusCode: 402, isRetryable: false });
      },
    });
    const r = await streamed();
    expect(r.error).toBeInstanceOf(AiFailure);
    expect((r.error as InstanceType<typeof AiFailure>).kind).toBe("spending-limit");
  });
});
