import { describe, expect, it } from "vitest";
import { standInOutside } from "../src/server/outside/stand-ins";
import { simulationAssistant } from "../src/simulation-assistant";
import { finalSimulation, parseSimulation } from "../src/simulation";

const setup = () => {
  const { outside, ai } = standInOutside();
  return { ai, assistant: simulationAssistant(outside.ai) };
};

describe("the Simulation assistant", () => {
  it("answers a description with words and a working Simulation, streaming the words in", async () => {
    const { assistant } = setup();
    const pieces: string[] = [];
    const r = await assistant.ask({ text: "Osmosis in a plant cell" }, { onChunk: (p) => pieces.push(p) });
    expect(r.status).toBe("answered");
    if (r.status !== "answered") return;
    expect(r.reply).toMatch(/Osmosis in a plant cell/);
    expect(r.reply).not.toContain("```");
    expect(parseSimulation(r.simulation)).toBeTruthy();
    expect(pieces.length).toBeGreaterThan(1);
  });

  it("tells the model the current Simulation so a change builds on it", async () => {
    const { assistant, ai } = setup();
    const first = await assistant.ask({ text: "Osmosis" });
    if (first.status !== "answered") throw new Error("no answer");
    await assistant.ask({ text: "Make it faster", current: first.simulation });
    const prompt = ai.promptsToMainModel().at(-1)!;
    expect(prompt.system).toContain("Asked: Osmosis");
    expect(prompt.messages.at(-1)!.content).toBe("Make it faster");
  });

  it("ignores a current Simulation that is not one (it comes from the request body as it is)", async () => {
    const { assistant, ai } = setup();
    for (const current of ["nonsense", 42, { code: 1, adjustable: "x" }, null]) {
      const r = await assistant.ask({ text: "Osmosis", current });
      expect(r.status).toBe("answered");
      expect(ai.promptsToMainModel().at(-1)!.system).not.toContain("The simulation now");
    }
  });

  it("passes a Teacher's text through the Guard: a blocked text never reaches the model", async () => {
    const { assistant, ai } = setup();
    const r = await assistant.ask({ text: "my name is Freja, mail me at f@example.org" });
    expect(r.status).toBe("blocked");
    expect(ai.promptsToMainModel()).toEqual([]);
  });

  it("says unavailable when the model is down, and when its reply holds no working Simulation", async () => {
    const { assistant, ai } = setup();
    ai.mainModelIsDown();
    expect((await assistant.ask({ text: "Osmosis" })).status).toBe("unavailable");
    ai.mainModelIsUp();
    ai.mainModelAnswers("I would rather chat.");
    expect((await assistant.ask({ text: "Osmosis" })).status).toBe("unusable");
  });

  it("keeps the chosen settings adjustable and fixes the others at their value", () => {
    const candidates = [
      { id: "a", label: "A", min: 0, max: 10, step: 1, value: 4 },
      { id: "b", label: "B", min: 0, max: 10, step: 1, value: 7 },
    ];
    const s = finalSimulation({ code: "simulation.report('x')", adjustable: candidates }, ["a"]);
    expect(s.adjustable.map((x) => x.id)).toEqual(["a"]);
    expect(s.code).toContain("simulation.report('x')");
    expect(s.code).toMatch(/"b":7/);
    expect(parseSimulation(s)).toBeTruthy();
    expect(finalSimulation({ code: "c", adjustable: candidates }, ["a", "b"]).code).toBe("c");
  });
});
