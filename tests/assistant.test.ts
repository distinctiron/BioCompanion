import { describe, expect, it } from "vitest";
import { openCheckDatabase } from "@/db/database";
import { migrate } from "@/db/migrate";
import { people } from "@/people";
import { assistant, DAILY_MESSAGES, MAX_MESSAGE_LENGTH } from "@/assistant";
import { standInOutside } from "@/server/outside/stand-ins";
import { catalog } from "@/catalog";
import { lessons } from "@/lessons";
import { exercises, exerciseInput } from "@/exercises";
import { media } from "@/media";
import { outsideServices } from "@/services";
import { readSettings } from "@/settings";

async function setup() {
  const db = await openCheckDatabase({ seed: false });
  await migrate(db);
  const ana = await people(db).findOrCreate({ email: "ana@school.example", name: "Ana Jensen", role: "Student" });
  const so = standInOutside();
  const a = assistant(db, so.outside.ai, so.clock.now);
  return { db, ana, so, a, ask: (text: string, extra: { conversationId?: string; path?: string } = {}, hooks = {}) => a.ask(ana.id, { text, path: extra.path ?? "/catalog", conversationId: extra.conversationId }, hooks) };
}

describe("asking the Assistant", () => {
  it("answers, saves the Conversation, and keeps follow-ups in it", async () => {
    const { ask, a, ana, so } = await setup();
    so.ai.mainModelAnswers("Osmosis is diffusion of water.");
    const first = await ask("What is osmosis?");
    expect(first).toMatchObject({ status: "answered", answer: "Osmosis is diffusion of water." });
    if (first.status !== "answered") throw new Error();
    const second = await ask("And in plants?", { conversationId: first.conversationId });
    expect(second).toMatchObject({ status: "answered", conversationId: first.conversationId });
    const list = await a.conversations(ana.id);
    expect(list).toHaveLength(1);
    expect(list[0].messages.map((m) => m.content)).toEqual(["What is osmosis?", "Osmosis is diffusion of water.", "And in plants?", "Osmosis is diffusion of water."]);
    // the model got the earlier turns on the follow-up
    expect(so.ai.promptsToMainModel()[1].messages.map((m) => m.role)).toEqual(["user", "assistant", "user"]);
  });

  it("sends the model no name or email, and says to answer in the language written", async () => {
    const { ask, so } = await setup();
    await ask("What is a cell?");
    const sent = JSON.stringify(so.ai.promptsToMainModel());
    expect(sent).not.toContain("Ana");
    expect(sent).not.toContain("ana@school.example");
    expect(so.ai.promptsToMainModel()[0].system).toMatch(/language the student writes in/i);
  });

  it("cuts a message at 1,000 characters", async () => {
    const { ask, so } = await setup();
    await ask("x".repeat(MAX_MESSAGE_LENGTH + 500));
    expect(so.ai.promptsToMainModel()[0].messages[0].content).toHaveLength(MAX_MESSAGE_LENGTH);
  });

  it("refuses the 51st message of a day, and counts again the next day", async () => {
    const { ask, so } = await setup();
    for (let i = 0; i < DAILY_MESSAGES; i++) expect((await ask(`Question ${i}`)).status).toBe("answered");
    expect(await ask("One too many")).toEqual({ status: "limit" });
    so.clock.advance(24 * 3600_000);
    expect((await ask("A new day")).status).toBe("answered");
  });

  it("allows one message at a time", async () => {
    const { ask, so } = await setup();
    let release: () => void = () => {};
    so.ai.holdMainModelUntil(new Promise<void>((r) => (release = r)));
    const first = ask("Slow question");
    await new Promise((r) => setTimeout(r, 20));
    expect(await ask("Impatient question")).toEqual({ status: "busy" });
    release();
    expect((await first).status).toBe("answered");
    expect((await ask("Next question")).status).toBe("answered");
  });

  it("a blocked text is saved nowhere and never reaches the main model", async () => {
    const { ask, so, a, ana } = await setup();
    const r = await ask("My classmate Oliver has diabetes", {}, {});
    expect(r).toEqual({ status: "blocked", category: "special-category" });
    expect(so.ai.promptsToMainModel()).toHaveLength(0);
    expect(await a.conversations(ana.id)).toHaveLength(0);
    expect((await so.outside.guardBlockCounts())["special-category"]).toBe(1);
    expect(JSON.stringify(so.logs.lines())).not.toContain("Oliver");
  });

  it("when the AI is down the question is not saved, and Retry works once it is back", async () => {
    const { ask, so, a, ana } = await setup();
    so.ai.mainModelFailsTimes(3);
    expect(await ask("What is a gene?")).toEqual({ status: "unavailable", reason: "ai-down" });
    expect(await a.conversations(ana.id)).toHaveLength(0);
    expect((await ask("What is a gene?")).status).toBe("answered");
  });

  it("when the Guard is down nothing is sent or stored", async () => {
    const { ask, so, a, ana } = await setup();
    so.ai.guardIsDown();
    expect((await ask("What is a gene?")).status).toBe("unavailable");
    expect(so.ai.promptsToMainModel()).toHaveLength(0);
    expect(await a.conversations(ana.id)).toHaveLength(0);
  });

  it("another Student's Conversation is not found", async () => {
    const { ask, db, so } = await setup();
    const r = await ask("What is a cell?");
    if (r.status !== "answered") throw new Error();
    const oliver = await people(db).findOrCreate({ email: "o@school.example", name: "Oliver", role: "Student" });
    const b = assistant(db, so.outside.ai, so.clock.now);
    expect(await b.ask(oliver.id, { text: "Hi", path: "/catalog", conversationId: r.conversationId }, {})).toEqual({ status: "not-found" });
  });

  it("knows the page it was asked from", async () => {
    const { ask, so } = await setup();
    await ask("Help", { path: "/progress" });
    expect(so.ai.promptsToMainModel()[0].system).toContain("Progress");
  });

  it("never sends an Answer key: not a marked-correct option, not an expected answer", async () => {
    const { ask, db, so } = await setup();
    const c = catalog(db);
    const s = await c.createSubject({ title: "Cells", level: "" });
    const m = await c.addModule(s.id, { name: "Membranes", summary: "" });
    const ex = exercises(db);
    const input = exerciseInput({ title: "Which organelle?", type: "multiple-choice", prompt: "Which organelle makes energy?", options: ["Mitochondrion-ZQX", "Ribosome-WVB"], correct: "0", points: "1" });
    if (!input.ok) throw new Error("bad input");
    const id = (await ex.create({ moduleId: m.id }, input.value))!.id;
    await ex.publish(id);
    await c.publish(s.id);
    await ask("Which one is right?", { path: `/catalog/${s.id}/exercises/${id}` });
    const prompt = so.ai.promptsToMainModel()[0];
    expect(prompt.system).toContain("Which organelle?");
    expect(JSON.stringify(prompt)).not.toContain("Mitochondrion-ZQX");
  });

  it("names a Visualization only when a Student may see it: in a Published Lesson of this Subject", async () => {
    const { ask, db, so } = await setup();
    const c = catalog(db);
    const md = media(db, outsideServices(readSettings({ FACTORY_CHECK: "1" })).media, "secret");
    const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
    const s = await c.createSubject({ title: "Cells", level: "" });
    const other = await c.createSubject({ title: "Genetics", level: "" });
    const m = await c.addModule(s.id, { name: "Membranes", summary: "" });
    const draft = (await lessons(db).add(m.id, { title: "Draft lesson", body: "" }))!;
    const viz = ((await md.upload({ title: "Secret-Draft-Viz", filename: "a.png", data: PNG })) as { id: string }).id;
    await md.place(draft.id, viz);
    await c.publish(s.id);
    await c.publish(other.id);
    // in a Draft Lesson: not named
    await ask("What is this?", { path: `/catalog/${s.id}/visualizations/${viz}` });
    expect(JSON.stringify(so.ai.promptsToMainModel()[0])).not.toContain("Secret-Draft-Viz");
    // published, but asked from another Subject's address: not named
    await lessons(db).publish(draft.id);
    await ask("And this?", { path: `/catalog/${other.id}/visualizations/${viz}` });
    expect(JSON.stringify(so.ai.promptsToMainModel()[1])).not.toContain("Secret-Draft-Viz");
    // published, its own Subject: named
    await ask("And now?", { path: `/catalog/${s.id}/visualizations/${viz}` });
    expect(so.ai.promptsToMainModel()[2].system).toContain("Secret-Draft-Viz");
  });

  it("says the Assistant is paused when the spending limit is reached, and keeps nothing", async () => {
    const { ask, a, ana, so } = await setup();
    so.ai.spendingLimitReached();
    expect(await ask("What is a cell?")).toEqual({ status: "unavailable", reason: "spending-limit" });
    expect(await a.conversations(ana.id)).toHaveLength(0);
  });
});
