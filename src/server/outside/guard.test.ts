import { describe, expect, it } from "vitest";
import { standInOutside } from "./stand-ins";

const question = "Is my classmate Freja Holm's diabetes caused by genes?";

const prompt = (text: string) => ({
  system: "You help biology students.",
  messages: [{ role: "user" as const, content: text }],
});

describe("the Guard in front of every AI call that carries free text", () => {
  it("never lets blocked text reach the main model, and only counts its category", async () => {
    const { outside, ai, records } = standInOutside();
    ai.guardBlocks(question, "special-category");

    const outcome = await outside.ai.ask({ use: "assistant", freeText: question, prompt });

    expect(outcome).toEqual({ status: "blocked", category: "special-category" });
    expect(ai.promptsToMainModel()).toEqual([]);
    expect(await outside.guardBlockCounts()).toEqual({
      personal: 0,
      "special-category": 1,
      abuse: 0,
      "off-topic": 0,
    });
    expect(JSON.stringify(records.everythingStored())).not.toContain("Freja");
  });

  it("sends text the Guard passes on to the main model", async () => {
    const { outside, ai } = standInOutside();
    ai.mainModelAnswers("Mitochondria make ATP.");

    const outcome = await outside.ai.ask({
      use: "assistant",
      freeText: "What do mitochondria do?",
      prompt,
    });

    expect(outcome).toEqual({ status: "answered", text: "Mitochondria make ATP." });
    expect(ai.promptsToMainModel()).toEqual([prompt("What do mitochondria do?")]);
  });
});

describe("when the Guard fails or does not answer", () => {
  it("treats a request as unsendable when the Guard is down", async () => {
    const { outside, ai } = standInOutside();
    ai.guardIsDown();

    const outcome = await outside.ai.ask({ use: "assistant", freeText: "What is DNA?", prompt });

    expect(outcome).toEqual({ status: "unavailable", reason: "ai-down" });
    expect(ai.promptsToMainModel()).toEqual([]);
  });

  it("treats a request as unsendable when the Guard does not answer in time", async () => {
    const { outside, ai } = standInOutside({ guardTimeoutMs: 20 });
    ai.guardNeverAnswers();

    const outcome = await outside.ai.ask({ use: "simulation", freeText: "A predator-prey model", prompt });

    expect(outcome).toEqual({ status: "unavailable", reason: "ai-down" });
    expect(ai.promptsToMainModel()).toEqual([]);
  });

  it("does not count anything as blocked when the Guard is down", async () => {
    const { outside, ai } = standInOutside();
    ai.guardIsDown();

    await outside.ai.ask({ use: "curriculum", freeText: "Draft a lesson on enzymes", prompt });

    expect(Object.values(await outside.guardBlockCounts())).toEqual([0, 0, 0, 0]);
  });
});
