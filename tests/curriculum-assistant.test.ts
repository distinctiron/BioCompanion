import { describe, expect, it } from "vitest";
import { openCheckDatabase, type Database } from "@/db/database";
import { migrate } from "@/db/migrate";
import { catalog } from "@/catalog";
import { lessons } from "@/lessons";
import { assistant } from "@/assistant";
import { people } from "@/people";
import { curriculumAssistant } from "@/curriculum-assistant";
import { standInOutside } from "@/server/outside/stand-ins";

async function setup(withModule = true) {
  const db = await openCheckDatabase({ seed: false });
  await migrate(db);
  const c = catalog(db);
  const subject = await c.createSubject({ title: "Cell Biology", level: "" });
  await c.publish(subject.id);
  const module = withModule ? await c.addModule(subject.id, { name: "Membranes", summary: "" }) : undefined;
  const so = standInOutside();
  return { db, subject, module, so, curriculum: curriculumAssistant(db, so.outside.ai, so.clock.now) };
}

async function ask(db: Database, so: ReturnType<typeof standInOutside>, subjectId: string, text: string) {
  const ana = (await people(db).findOrCreate({ email: "a@x.example", name: "Ana A", role: "Student" }))!;
  await assistant(db, so.outside.ai, so.clock.now).ask(ana.id, { text, path: `/catalog/${subjectId}` });
}

describe("curriculum assistant: insights", () => {
  it("is empty for a blank message and never asks the model", async () => {
    const { curriculum, so } = await setup();
    expect(await curriculum.insights("   ")).toEqual({ status: "empty" });
    expect(so.ai.promptsToMainModel()).toHaveLength(0);
  });

  it("answers from the Questions asked, quoted in the prompt", async () => {
    const { curriculum, db, so, subject } = await setup();
    await ask(db, so, subject.id, "How does osmosis work?");
    so.ai.mainModelAnswers("Osmosis is asked most.");
    expect(await curriculum.insights("Summarize")).toEqual({ status: "answered", answer: "Osmosis is asked most." });
    expect(JSON.stringify(so.ai.promptsToMainModel().at(-1))).toContain('\\"How does osmosis work?\\"');
  });

  it("reports a blocked message and an unavailable model", async () => {
    const { curriculum, so } = await setup();
    so.ai.guardBlocks("bad", "personal");
    expect(await curriculum.insights("bad")).toMatchObject({ status: "blocked" });
    so.ai.guardIsUp();
    so.ai.mainModelIsDown();
    expect(await curriculum.insights("fine")).toMatchObject({ status: "unavailable" });
  });
});

describe("curriculum assistant: draftLesson", () => {
  it("has no questions for an unknown theme", async () => {
    const { curriculum, subject } = await setup();
    expect(await curriculum.draftLesson(subject.id, "Nothing")).toEqual({ status: "no-questions" });
  });

  it("has no module when the Subject has none", async () => {
    const { curriculum, db, so, subject } = await setup(false);
    await ask(db, so, subject.id, "How does osmosis work?");
    expect(await curriculum.draftLesson(subject.id, "Osmosis")).toEqual({ status: "no-module" });
  });

  it("drafts a Draft Lesson marked as drafted by the assistant, never published", async () => {
    const { curriculum, db, so, subject, module } = await setup();
    await ask(db, so, subject.id, "How does osmosis work?");
    so.ai.mainModelAnswers("Osmosis moves water.");
    const result = await curriculum.draftLesson(subject.id, "Osmosis");
    expect(result).toMatchObject({ status: "drafted", subjectId: subject.id });
    const lesson = (await lessons(db).get((result as { lessonId: string }).lessonId))!;
    expect(lesson).toMatchObject({ title: "Osmosis", status: "draft", drafted_by_assistant: true, module_id: module!.id });
  });

  it("drafts from the Questions with no theme (an empty theme), titled by the most asked of them", async () => {
    const { curriculum, db, so, subject } = await setup();
    await ask(db, so, subject.id, "Why is it so?");
    so.ai.mainModelAnswers("A short lesson.");
    const result = await curriculum.draftLesson(subject.id, "");
    expect(result).toMatchObject({ status: "drafted", subjectId: subject.id });
    const lesson = (await lessons(db).get((result as { lessonId: string }).lessonId))!;
    expect(lesson).toMatchObject({ title: "Why is it so?", status: "draft", drafted_by_assistant: true });
  });
});
