import { describe, expect, it } from "vitest";
import { openCheckDatabase } from "@/db/database";
import { migrate } from "@/db/migrate";
import { catalog } from "@/catalog";
import { exercises, isBuilt, simulationInput } from "@/exercises";
import { STARTER } from "@/simulation-assistant";
import { FRAME_POLICY, FRAME_SANDBOX, parseSimulation, simulationDocument } from "@/simulation";

const STUDENT = "00000000-0000-4000-8000-0000000000aa";
const slider = { id: "heat", label: "Heat", min: 0, max: 10, step: 1, value: 5 };
const beside = [{ text: "It speeds up.", format: "true-false", truth: "true" }];
const make = (over: Record<string, unknown> = {}) =>
  simulationInput({ title: "Heat", prompt: "Watch.", simulation: { code: "simulation.report('hi')", adjustable: [slider] }, questions: beside, ...over });

describe("a Simulation Exercise", () => {
  it("needs code, valid sliders and a question beside it", () => {
    expect(make().ok).toBe(true);
    expect(make({ simulation: { code: "  ", adjustable: [] } })).toEqual({ ok: false, error: "errNeedSimulation" });
    expect(make({ simulation: { code: "x", adjustable: [{ ...slider, value: 99 }] } })).toEqual({ ok: false, error: "errNeedSimulation" });
    expect(make({ simulation: { code: "x", adjustable: [{ ...slider, id: "Bad id" }] } })).toEqual({ ok: false, error: "errNeedSimulation" });
    expect(make({ questions: [] })).toEqual({ ok: false, error: "errNeedQuestion" });
  });

  it("is given to a Student with its code and sliders, and scored by the questions beside it alone", async () => {
    const db = await openCheckDatabase({ seed: false });
    await migrate(db);
    const c = catalog(db);
    const s = await c.createSubject({ title: "Cells", level: "" });
    await c.publish(s.id);
    const m = await c.addModule(s.id, { name: "Energy", summary: "" });
    const x = exercises(db);
    const r = make();
    if (!r.ok) throw new Error(r.error);
    const e = (await x.create({ moduleId: m.id }, r.value))!;
    await x.publish(e.id);
    const view = (await x.forStudent(e.id))!;
    expect(view.exercise.simulation?.adjustable).toEqual([slider]);
    expect(JSON.stringify(view)).not.toContain('"truth"');
    expect(await x.submit(STUDENT, e.id, { answers: [] })).toBe("no-answer");
    const right = await x.submit(STUDENT, e.id, { answers: ["true"] });
    expect(right).toMatchObject({ score: 100 });
    const wrong = await x.submit(STUDENT, e.id, { answers: ["false"] });
    expect(wrong).toMatchObject({ score: 0 });
  });
});

describe("a Simulation Exercise whose Simulation was never built", () => {
  it("can be kept as a draft but is not published", async () => {
    const db = await openCheckDatabase({ seed: false });
    await migrate(db);
    const c = catalog(db);
    const s = await c.createSubject({ title: "Cells", level: "" });
    await c.publish(s.id);
    const m = await c.addModule(s.id, { name: "Energy", summary: "" });
    const x = exercises(db);
    const r = make({ simulation: STARTER });
    if (!r.ok) throw new Error(r.error);
    const e = (await x.create({ moduleId: m.id }, r.value))!;
    expect(await x.publish(e.id)).toBeUndefined();
    expect((await x.get(e.id))?.status).toBe("draft");
    expect(isBuilt(e.settings)).toBe(false);
  });
});

describe("the frame's document", () => {
  const s = parseSimulation({ code: "while (true) {} </script><script>alert(1)</script>", adjustable: [slider] })!;
  const doc = simulationDocument(s);

  it("puts the policy before anything else, and blocks the network", () => {
    expect(doc.indexOf("Content-Security-Policy")).toBeLessThan(doc.indexOf("<script"));
    expect(FRAME_POLICY).toContain("default-src 'none'");
    expect(FRAME_POLICY).toContain("connect-src 'none'");
    expect(FRAME_SANDBOX).toBe("allow-scripts"); // never allow-same-origin
  });

  it("holds the code only as text for a worker: it cannot close the script around it", () => {
    expect(doc).not.toContain("</script><script>alert");
    expect(doc.match(/<script/g)).toHaveLength(1);
  });
});
