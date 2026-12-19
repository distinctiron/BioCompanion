import { describe, expect, it } from "vitest";
import { standInOutside } from "./stand-ins";

const prompt = (text: string) => ({ system: "Mark the answer.", messages: [{ role: "user" as const, content: text }] });
const ask = { use: "marking" as const, freeText: "Osmosis moves water across a membrane", prompt };

describe("calling the main model after the Guard passed the text", () => {
  it("retries a failed call twice before answering", async () => {
    const { outside, ai } = standInOutside();
    ai.mainModelFailsTimes(2);
    ai.mainModelAnswers("right");

    expect(await outside.ai.ask(ask)).toEqual({ status: "answered", text: "right" });
    expect(ai.promptsToMainModel()).toHaveLength(3);
  });

  it("gives up as unavailable after the second retry fails", async () => {
    const { outside, ai } = standInOutside();
    ai.mainModelIsDown();

    expect(await outside.ai.ask(ask)).toEqual({ status: "unavailable", reason: "ai-down" });
    expect(ai.promptsToMainModel()).toHaveLength(3);
  });

  it("says the spending limit is reached, without retrying", async () => {
    const { outside, ai } = standInOutside();
    ai.spendingLimitReached();

    expect(await outside.ai.ask(ask)).toEqual({ status: "unavailable", reason: "spending-limit" });
    expect(ai.promptsToMainModel()).toEqual([]);
  });
});
