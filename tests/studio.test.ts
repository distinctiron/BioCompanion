import { describe, expect, it } from "vitest";
import { openCheckDatabase } from "@/db/database";
import { migrate } from "@/db/migrate";
import { standInOutside } from "@/server/outside/stand-ins";
import { studio, studioOpen, STUDIO_LOCAL_HEADER } from "@/studio";
import { checkStudioAnswer, studentForm, type StudioExercise } from "@/studio-exercise";

async function setup() {
  const db = await openCheckDatabase({ seed: false });
  await migrate(db);
  const so = standInOutside();
  return { db, so, s: studio(db, so.outside.ai) };
}

describe("the generation studio", () => {
  it("makes a draft of the chosen kind through the Guarded AI; it is not approved", async () => {
    const { s, so } = await setup();
    const made = await s.generate({ kind: "Visualization", text: "A cutaway of a mitochondrion" });
    expect(made.status).toBe("answered");
    if (made.status !== "answered") return;
    expect(made.draft).toMatchObject({ kind: "Visualization", approved: false });
    expect(made.draft.code).toBeTruthy();
    expect(so.ai.promptsToMainModel()[0].system).toContain("Visualization");
    expect(await s.approved()).toEqual([]);
  });

  it("refuses Approve draft while the accuracy checkbox is unticked", async () => {
    const { s } = await setup();
    const made = await s.generate({ kind: "Multiple choice", text: "Which organelle makes ATP?" });
    if (made.status !== "answered") throw new Error("no draft");
    expect(await s.approve(made.draft.id, false)).toBe("notChecked");
    expect((await s.draft(made.draft.id))?.approved).toBe(false);
    expect(await s.approve(made.draft.id, true)).toBe("approved");
    expect((await s.approved()).map((d) => d.id)).toEqual([made.draft.id]);
  });

  it("asking for changes keeps the draft unapproved, even one approved before", async () => {
    const { s } = await setup();
    const made = await s.generate({ kind: "Ordering", text: "Steps of mitosis" });
    if (made.status !== "answered") throw new Error("no draft");
    await s.approve(made.draft.id, true);
    const changed = await s.generate({ kind: "Ordering", text: "Add a step for cytokinesis", draftId: made.draft.id });
    expect(changed.status).toBe("answered");
    if (changed.status !== "answered") return;
    expect(changed.draft).toMatchObject({ id: made.draft.id, approved: false });
    expect(await s.approved()).toEqual([]);
  });

  it("when the assistant fails, the last draft stays as it was", async () => {
    const { s, so } = await setup();
    const made = await s.generate({ kind: "Visualization", text: "A leaf cell" });
    if (made.status !== "answered") throw new Error("no draft");
    so.ai.mainModelFailsTimes(3);
    expect((await s.generate({ kind: "Visualization", text: "Add chloroplasts", draftId: made.draft.id })).status).toBe("unavailable");
    expect((await s.draft(made.draft.id))?.code).toBe(made.draft.code);
  });

  it("a blocked prompt makes nothing and is not stored", async () => {
    const { s, db } = await setup();
    expect(await s.generate({ kind: "Visualization", text: "Mail it to ida@skole.dk" })).toEqual({ status: "blocked", category: "personal" });
    expect(await db.query("SELECT * FROM studio_drafts")).toEqual([]);
  });

  it("keeps the Teacher's rating and feedback on a draft", async () => {
    const { s } = await setup();
    const made = await s.generate({ kind: "Short answer", text: "Why do cells need mitochondria?" });
    if (made.status !== "answered") throw new Error("no draft");
    expect(await s.feedback(made.draft.id, "Somewhat", "Make the labels larger")).toBe("saved");
    expect(await s.feedback(made.draft.id, "Brilliant", "x")).toBe("invalid");
    expect(await s.feedbackOn(made.draft.id)).toMatchObject([{ rating: "Somewhat", text: "Make the labels larger" }]);
  });
});

describe("exercise drafts, each tried in its own form", () => {
  it("drafts a Multiple choice as choices with one right answer, not as code with sliders", async () => {
    const { s, so } = await setup();
    const made = await s.generate({ kind: "Multiple choice", text: "Which organelle releases energy from glucose?" });
    if (made.status !== "answered") throw new Error(`no draft: ${made.status}`);
    expect(made.draft.exercise).toMatchObject({ type: "multiple-choice", prompt: expect.any(String), choices: expect.any(Array), answer: expect.any(Number) });
    expect(made.draft.adjustable).toEqual([]);
    expect(so.ai.promptsToMainModel()[0].system).toContain('"choices"');
    expect(so.ai.promptsToMainModel()[0].system).not.toContain("slider");
  });

  it.each([
    ["Quick knowledge check", "quick-check"],
    ["Short answer", "short-answer"],
    ["Ordering", "ordering"],
    ["Label the diagram", "label-diagram"],
    ["Visualization-based", "visualization"],
  ] as const)("drafts a %s in its own form", async (kind, type) => {
    const { s } = await setup();
    const made = await s.generate({ kind, text: "Cellular respiration" });
    if (made.status !== "answered") throw new Error(`no draft: ${made.status}`);
    expect(made.draft.exercise?.type).toBe(type);
    // a label-the-diagram and a visualization-based exercise draw their picture in the locked frame; the others have no code
    expect(!!made.draft.code).toBe(type === "label-diagram" || type === "visualization");
  });

  it("a Visualization or a Simulation stays code with sliders and has no exercise form", async () => {
    const { s } = await setup();
    const made = await s.generate({ kind: "Simulation", text: "Diffusion" });
    if (made.status !== "answered") throw new Error("no draft");
    expect(made.draft.exercise).toBeNull();
    expect(made.draft.adjustable.length).toBeGreaterThan(0);
  });

  it("an answer that is not an exercise of the chosen kind is unusable and makes nothing", async () => {
    const { s, so, db } = await setup();
    so.ai.mainModelAnswers('Here it is.\n```json\n{"code": "simulation.report(1)", "adjustable": []}\n```');
    expect((await s.generate({ kind: "Multiple choice", text: "Which organelle makes ATP?" })).status).toBe("unusable");
    so.ai.mainModelAnswers('Here.\n```json\n{"prompt": "Pick", "choices": ["A", "B"], "answer": 5}\n```');
    expect((await s.generate({ kind: "Multiple choice", text: "Which organelle makes ATP?" })).status).toBe("unusable");
    expect(await db.query("SELECT * FROM studio_drafts")).toEqual([]);
  });

  it("checks a Multiple choice answer: the right choice scores 100, another 0, none asks for a choice", () => {
    const mc = { type: "multiple-choice", prompt: "Which makes ATP?", choices: ["Ribosome", "Mitochondrion"], answer: 1 } satisfies StudioExercise as StudioExercise;
    expect(checkStudioAnswer("d", mc, { choice: "1" })).toMatchObject({ score: 100 });
    expect(checkStudioAnswer("d", mc, { choice: "0" })).toMatchObject({ score: 0 });
    expect(checkStudioAnswer("d", mc, {})).toBe("no-answer");
  });

  it("checks an Ordering as the Exercise page does: the steps are shown shuffled, and each placed right is one part", () => {
    const steps = ["First", "Second", "Third"];
    const ord: StudioExercise = { type: "ordering", prompt: "Order them", steps };
    const shown = studentForm("draft-1", ord).steps!;
    expect([...shown].sort()).toEqual(["First", "Second", "Third"]);
    expect(shown).not.toEqual(steps);
    const right = Object.fromEntries(shown.map((step, j) => [`pos${j}`, String(steps.indexOf(step) + 1)]));
    expect(checkStudioAnswer("draft-1", ord, right)).toMatchObject({ score: 100 });
    const wrong = Object.fromEntries(shown.map((_, j) => [`pos${j}`, "1"]));
    expect(checkStudioAnswer("draft-1", ord, wrong)).toMatchObject({ score: 33 });
  });

  it("checks quick-check questions and label spots part by part", () => {
    const qc = { type: "quick-check", prompt: "Check", questions: [{ text: "ATP is energy", choices: ["True", "False"], answer: 0 }, { text: "Where?", choices: ["Nucleus", "Mitochondrion"], answer: 1 }] } satisfies StudioExercise as StudioExercise;
    expect(checkStudioAnswer("d", qc, { q0: "0", q1: "0" })).toMatchObject({ score: 50, parts: [{ correct: true }, { correct: false }] });
    const ld = { type: "label-diagram", prompt: "Label", labels: [{ text: "Matrix", x: 0.5, y: 0.5 }, { text: "Outer membrane", x: 0.1, y: 0.5 }] } satisfies StudioExercise as StudioExercise;
    expect(checkStudioAnswer("d", ld, { x0: "0.52", y0: "0.5", x1: "0.9", y1: "0.9" })).toMatchObject({ score: 50 });
    expect(studentForm("d", ld).labels).toEqual(["Matrix", "Outer membrane"]);
  });

  it("marks a Short answer draft against its model answer through the Guarded AI; nothing is stored", async () => {
    const { s, db } = await setup();
    const made = await s.generate({ kind: "Short answer", text: "Why do cells need mitochondria?" });
    if (made.status !== "answered" || made.draft.exercise?.type !== "short-answer") throw new Error("no short answer draft");
    expect(await s.markShortAnswer(made.draft.id, made.draft.exercise.modelAnswer)).toMatchObject({ status: "marked", mark: 100 });
    expect(await s.markShortAnswer(made.draft.id, "zzz")).toMatchObject({ status: "marked", mark: 0 });
    expect(await s.markShortAnswer(made.draft.id, "Mail it to ida@skole.dk")).toEqual({ status: "blocked" });
    expect(await s.markShortAnswer("00000000-0000-4000-8000-0000000000ff", "x")).toEqual({ status: "unavailable" });
    expect((await db.query("SELECT * FROM studio_drafts")).length).toBe(1);
  });
});

describe("who reaches the studio", () => {
  const local = new Headers({ [STUDIO_LOCAL_HEADER]: "1" });
  it("is open only to a request the local server marked as from this computer", () => {
    expect(studioOpen(local, {})).toBe(true);
    expect(studioOpen(new Headers(), {})).toBe(false);
  });
  it("is never open in the deployed app, whatever the request says", () => {
    expect(studioOpen(local, { VERCEL: "1" })).toBe(false);
  });
});
