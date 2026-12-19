import { describe, expect, it } from "vitest";
import { standInOutside } from "./stand-ins";

const question = "Ida Berg (ida.berg@skole.dk) says her password hunter2 is about her asthma: why do lungs wheeze?";
const prompt = (text: string) => ({ system: "Answer as a biology tutor.", messages: [{ role: "user" as const, content: text }] });
const studentContent = ["Ida", "Berg", "ida.berg@skole.dk", "hunter2", "asthma", "wheeze"];

function expectNoStudentContent(lines: string[]) {
  const all = lines.join("\n");
  for (const piece of studentContent) expect(all).not.toContain(piece);
}

describe("server logs of AI calls", () => {
  it("record an AI failure by use and stage, without the prompt or the error's text", async () => {
    const { outside, ai, logs } = standInOutside();
    ai.mainModelFailsWith(new Error(`400 Bad Request: could not process "${question}"`));

    await outside.ai.ask({ use: "assistant", freeText: "Why do lungs wheeze?", prompt: () => prompt(question) });

    const failures = logs.entries().filter((e) => e.event === "ai-failure");
    expect(failures).toHaveLength(3);
    expect(failures[0]).toMatchObject({ use: "assistant", stage: "model" });
    expectNoStudentContent(logs.lines());
  });

  it("record a Guard failure without the text it was checking", async () => {
    const { outside, ai, logs } = standInOutside();
    ai.guardIsDown();

    await outside.ai.ask({ use: "assistant", freeText: question, prompt });

    expect(logs.entries()).toContainEqual(expect.objectContaining({ event: "ai-failure", use: "assistant", stage: "guard" }));
    expectNoStudentContent(logs.lines());
  });

  it("record a Guard block by its category only, never the blocked text", async () => {
    const { outside, ai, logs } = standInOutside();
    ai.guardBlocks(question, "special-category");

    await outside.ai.ask({ use: "assistant", freeText: question, prompt });

    expect(logs.entries()).toContainEqual({ event: "guard-block", use: "assistant", category: "special-category" });
    expectNoStudentContent(logs.lines());
  });
});

describe("server logs of requests and errors", () => {
  it("record a request's method, path and status, without its query", () => {
    const { log, logs } = standInOutside();

    log.request({ method: "GET", url: "/reset-password?email=ida.berg%40skole.dk&password=hunter2", status: 200, ms: 12 });

    expect(logs.entries()).toEqual([{ event: "request", method: "GET", path: "/reset-password", status: 200, ms: 12 }]);
  });

  it("mask long tokens in a request's path", () => {
    const { log, logs } = standInOutside();

    log.request({ method: "GET", url: "/recover/Zx8Qd0rT4mWb7Kc2Lp9Vn3Yh", status: 302, ms: 3 });

    expect(logs.entries()[0]).toMatchObject({ path: "/recover/…" });
  });

  it("record an error by where it happened and its kind, never its message", () => {
    const { log, logs } = standInOutside();

    log.error("join-class", new TypeError(`no account for ida.berg@skole.dk with password hunter2`));

    expect(logs.entries()).toEqual([{ event: "error", where: "join-class", kind: "TypeError" }]);
    expectNoStudentContent(logs.lines());
  });
});
