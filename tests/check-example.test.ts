import { afterEach, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { exampleAddress } from "@/check/example";
import { proxy } from "../proxy";

// The seeded example, by its fixed ids: the Subject Cell Biology, its Lesson Diffusion, the picture
// "Particles crossing a membrane" and the visualization-based Exercise "Find the channel".
const SUBJECT = "00000000-0000-4000-8000-000000000004";
const LESSON = "00000000-0000-4000-8000-00000000000b";
const VISUALIZATION = "00000000-0000-4000-8000-000000001000";
const EXERCISE = "00000000-0000-4000-8000-000000001001";
// "Trace the transport path", the seeded Simulation Exercise in Membranes (after "Find the channel", an Ordering and a label-the-diagram).
const SIMULATION = "00000000-0000-4000-8000-000000001007";

describe("check: a catalog route's placeholders stand for the seeded example", () => {
  it("in check mode each page's address with its placeholders left in is the seeded example's address", () => {
    expect(exampleAddress("/catalog/[id]", true)).toBe(`/catalog/${SUBJECT}`);
    expect(exampleAddress("/catalog/[id]/lessons/[lessonId]", true)).toBe(`/catalog/${SUBJECT}/lessons/${LESSON}`);
    expect(exampleAddress("/catalog/[id]/visualizations/[vizId]", true)).toBe(`/catalog/${SUBJECT}/visualizations/${VISUALIZATION}`);
    expect(exampleAddress("/catalog/[id]/exercises/[exerciseId]", true)).toBe(`/catalog/${SUBJECT}/exercises/${EXERCISE}`);
    expect(exampleAddress("/teacher/catalog/[id]", true)).toBe(`/teacher/catalog/${SUBJECT}`);
    expect(exampleAddress("/teacher/catalog/[id]/exercises/new", true)).toBe(`/teacher/catalog/${SUBJECT}/exercises/new`);
    expect(exampleAddress("/teacher/catalog/[id]/exercises/[exerciseId]", true)).toBe(`/teacher/catalog/${SUBJECT}/exercises/${EXERCISE}`);
  });

  it("a Subject written [subjectId] is the seeded Subject, and the SimulationBuilder's Exercise is the seeded Simulation Exercise", () => {
    expect(exampleAddress("/teacher/catalog/[subjectId]", true)).toBe(`/teacher/catalog/${SUBJECT}`);
    expect(exampleAddress("/teacher/catalog/[subjectId]/exercises/[exerciseId]", true)).toBe(`/teacher/catalog/${SUBJECT}/exercises/${EXERCISE}`);
    expect(exampleAddress("/teacher/catalog/%5BsubjectId%5D/exercises/%5BexerciseId%5D", true)).toBe(`/teacher/catalog/${SUBJECT}/exercises/${EXERCISE}`);
    expect(exampleAddress("/teacher/catalog/[subjectId]/exercises/[exerciseId]/simulation", true)).toBe(`/teacher/catalog/${SUBJECT}/exercises/${SIMULATION}/simulation`);
    expect(exampleAddress("/teacher/catalog/[id]/exercises/[exerciseId]/simulation", true)).toBe(`/teacher/catalog/${SUBJECT}/exercises/${SIMULATION}/simulation`);
    expect(exampleAddress("/teacher/catalog/<id>/exercises/<id>/simulation", true)).toBe(`/teacher/catalog/${SUBJECT}/exercises/${SIMULATION}/simulation`);
    expect(exampleAddress(`/teacher/catalog/${SUBJECT}/exercises/${EXERCISE}/simulation`, true)).toBeUndefined();
    expect(exampleAddress("/teacher/catalog/[subjectId]/exercises/[exerciseId]/simulation", false)).toBeUndefined();
  });

  it("a placeholder is known as a browser sends it too, with its brackets encoded", () => {
    expect(exampleAddress("/catalog/%5Bid%5D/exercises/%5BexerciseId%5D", true)).toBe(`/catalog/${SUBJECT}/exercises/${EXERCISE}`);
  });

  it("the seeded Simulation Exercises have placeholders and fixed ids too, and a placeholder written in angle brackets is understood by where it stands", () => {
    expect(exampleAddress("/catalog/[id]/exercises/[simulationId]", true)).toBe(`/catalog/${SUBJECT}/exercises/${SIMULATION}`);
    expect(exampleAddress("/catalog/<id>/exercises/<id>", true)).toBe(`/catalog/${SUBJECT}/exercises/${SIMULATION}`);
    expect(exampleAddress("/catalog/%3Cid%3E/exercises/%3CsimulationId%3E", true)).toBe(`/catalog/${SUBJECT}/exercises/${SIMULATION}`);
    expect(exampleAddress("/catalog/<id>/lessons/<id>", true)).toBe(`/catalog/${SUBJECT}/lessons/${LESSON}`);
  });

  it("the Exercise page asked for by itself, /exercises/<placeholder>, is the seeded Simulation Exercise in its Subject", () => {
    const simulation = `/catalog/${SUBJECT}/exercises/${SIMULATION}`;
    expect(exampleAddress("/exercises/[id]", true)).toBe(simulation);
    expect(exampleAddress("/exercises/%5Bid%5D", true)).toBe(simulation);
    expect(exampleAddress("/exercises/<id>", true)).toBe(simulation);
    expect(exampleAddress("/exercises/%3Cid%3E", true)).toBe(simulation);
    expect(exampleAddress("/exercises/[exerciseId]", true)).toBe(simulation);
    expect(exampleAddress("/exercises/[simulationId]/", true)).toBe(simulation);
    // the other seeded Simulations keep their own placeholders
    expect(exampleAddress("/exercises/[leakySimulationId]", true)).toBe(`/catalog/${SUBJECT}/exercises/00000000-0000-4000-8000-000000001009`);
    expect(exampleAddress("/exercises/<frozenSimulationId>", true)).toBe(`/catalog/${SUBJECT}/exercises/00000000-0000-4000-8000-00000000100b`);
  });

  it("only a placeholder after /exercises/ is the example: an id, the bare word or anything deeper is left as it is", () => {
    expect(exampleAddress("/exercises", true)).toBeUndefined();
    expect(exampleAddress("/exercises/", true)).toBeUndefined();
    expect(exampleAddress(`/exercises/${SIMULATION}`, true)).toBeUndefined();
    expect(exampleAddress("/exercises/new", true)).toBeUndefined();
    expect(exampleAddress("/exercises/[id]/edit", true)).toBeUndefined();
    expect(exampleAddress("/api/exercises/[id]", true)).toBeUndefined();
    expect(exampleAddress("/exercises/%E0%A4%A", true)).toBeUndefined();
  });

  it("in check mode a real id is left as it is, beside a placeholder too", () => {
    expect(exampleAddress("/catalog/abc/exercises/def", true)).toBeUndefined();
    expect(exampleAddress(`/catalog/${SUBJECT}`, true)).toBeUndefined();
    expect(exampleAddress("/catalog/abc/exercises/[exerciseId]", true)).toBe(`/catalog/abc/exercises/${EXERCISE}`);
  });

  it("only the catalog's pages have an example: nothing else is given another address", () => {
    expect(exampleAddress("/catalog", true)).toBeUndefined();
    expect(exampleAddress("/api/catalog/subjects/[id]", true)).toBeUndefined();
    expect(exampleAddress("/media/[id]", true)).toBeUndefined();
    expect(exampleAddress("/catalog/%E0%A4%A", true)).toBeUndefined();
  });

  it("outside check mode a placeholder is left as it is, so the page is not found", () => {
    expect(exampleAddress("/catalog/[id]", false)).toBeUndefined();
    expect(exampleAddress("/teacher/catalog/[id]/exercises/[exerciseId]", false)).toBeUndefined();
    expect(exampleAddress("/exercises/[id]", false)).toBeUndefined();
    expect(exampleAddress("/exercises/%5Bid%5D", false)).toBeUndefined();
    expect(exampleAddress("/exercises/<id>", false)).toBeUndefined();
  });
});

describe("every request passes the proxy, which shows the example on a placeholder address", () => {
  const env = (e: Record<string, string>) => {
    delete process.env.FACTORY_CHECK;
    delete process.env.FACTORY_PASS_KEY;
    Object.assign(process.env, e);
  };
  afterEach(() => env({}));
  const shown = (path: string) => proxy(new NextRequest(`http://localhost${path}`)).headers.get("x-middleware-rewrite");

  it("in check mode the page of the seeded example is shown, with what was asked after the '?' kept", () => {
    env({ FACTORY_CHECK: "1" });
    expect(shown("/catalog/[id]/exercises/[exerciseId]?choose=1")).toBe(`http://localhost/catalog/${SUBJECT}/exercises/${EXERCISE}?choose=1`);
    expect(shown("/teacher/catalog/[id]")).toBe(`http://localhost/teacher/catalog/${SUBJECT}`);
  });

  it("in check mode /exercises/[id], the Exercise page asked for by itself, shows the seeded Simulation Exercise", () => {
    env({ FACTORY_CHECK: "1" });
    expect(shown("/exercises/[id]")).toBe(`http://localhost/catalog/${SUBJECT}/exercises/${SIMULATION}`);
    expect(shown("/exercises/%5Bid%5D")).toBe(`http://localhost/catalog/${SUBJECT}/exercises/${SIMULATION}`);
    expect(shown("/exercises/%3Cid%3E?preview=1")).toBe(`http://localhost/catalog/${SUBJECT}/exercises/${SIMULATION}?preview=1`);
  });

  it("in check mode an address without a placeholder is shown as it is", () => {
    env({ FACTORY_CHECK: "1" });
    expect(shown(`/catalog/${SUBJECT}`)).toBeNull();
    expect(shown("/login")).toBeNull();
  });

  it("outside check mode a placeholder address is shown as it is (not found), on a preview with a pass key too", () => {
    env({});
    expect(shown("/catalog/[id]")).toBeNull();
    env({ FACTORY_PASS_KEY: "k" });
    expect(shown("/catalog/[id]/exercises/[exerciseId]")).toBeNull();
    expect(shown("/exercises/[id]")).toBeNull();
    env({});
    expect(shown("/exercises/[id]")).toBeNull();
    expect(shown("/exercises/%5Bid%5D")).toBeNull();
    expect(shown("/exercises/%3Cid%3E")).toBeNull();
  });
});
