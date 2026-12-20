import { describe, expect, it } from "vitest";
import { openCheckDatabase, newId, type Database } from "@/db/database";
import { migrate } from "@/db/migrate";
import { catalog } from "@/catalog";
import { lessons } from "@/lessons";
import { assistant } from "@/assistant";
import { questionTrends } from "@/question-trends";
import { standInOutside } from "@/server/outside/stand-ins";
import { people } from "@/people";

async function setup() {
  const db = await openCheckDatabase({ seed: false });
  await migrate(db);
  const c = catalog(db);
  const cells = await c.createSubject({ title: "Cell Biology", level: "" });
  await c.publish(cells.id);
  const module = await c.addModule(cells.id, { name: "Membranes", summary: "" });
  const l = lessons(db);
  const diffusion = (await l.add(module.id, { title: "Diffusion", body: "Particles spread out." }))!;
  await l.publish(diffusion.id);
  const p = people(db);
  const ana = (await p.findOrCreate({ email: "a@x.example", name: "Ana A", role: "Student" }))!;
  const bo = (await p.findOrCreate({ email: "b@x.example", name: "Bo B", role: "Student" }))!;
  return { db, cells, diffusion, ana, bo };
}

async function ask(db: Database, personId: string, text: string, path: string, at = new Date()) {
  const { outside } = standInOutside();
  const result = await assistant(db, outside.ai, () => at).ask(personId, { text, path });
  return result;
}

describe("question trends", () => {
  it("groups Questions by Subject, Lesson and theme and counts how often each was asked, without who asked", async () => {
    const { db, cells, diffusion, ana, bo } = await setup();
    const path = `/catalog/${cells.id}/lessons/${diffusion.id}`;
    await ask(db, ana.id, "How is osmosis different from diffusion?", path);
    await ask(db, bo.id, "how is osmosis  different from diffusion", path);
    await ask(db, bo.id, "Why does osmosis need a membrane?", `/catalog/${cells.id}`);
    const trends = await questionTrends(db).trends({});
    expect(trends.total).toBe(3);
    const top = trends.questions[0];
    expect(top).toMatchObject({ text: "How is osmosis different from diffusion?", count: 2, subject: "Cell Biology", lesson: "Diffusion", theme: "Osmosis" });
    expect(trends.themes[0]).toMatchObject({ theme: "Osmosis", subject: "Cell Biology", count: 3 });
    expect(JSON.stringify(trends)).not.toContain(ana.id);
    expect(JSON.stringify(trends)).not.toContain("Ana");
  });

  it("drops Questions of deleted Conversations, and keeps only the period asked for", async () => {
    const { db, cells, ana } = await setup();
    const store = assistant(db, standInOutside().outside.ai, () => new Date());
    const old = new Date(Date.now() - 20 * 86_400_000);
    await ask(db, ana.id, "What is a ribosome?", `/catalog/${cells.id}`, old);
    const fresh = await store.ask(ana.id, { text: "What is a vacuole?", path: `/catalog/${cells.id}` });
    expect((await questionTrends(db).trends({ period: "week" })).questions.map((q) => q.text)).toEqual(["What is a vacuole?"]);
    expect((await questionTrends(db).trends({ period: "all" })).total).toBe(2);
    if (fresh.status !== "answered") throw new Error("expected an answer");
    await store.deleteConversation(ana.id, fresh.conversationId);
    expect((await questionTrends(db).trends({})).questions.map((q) => q.text)).toEqual(["What is a ribosome?"]);
  });

  it("marks a theme Covered, Partly covered or a Gap by what the Published Lessons say", async () => {
    const { db, cells, ana } = await setup();
    await ask(db, ana.id, "What is diffusion exactly?", `/catalog/${cells.id}`);
    await ask(db, ana.id, "Which particles spread out?", `/catalog/${cells.id}`);
    await ask(db, ana.id, "How do plasmids transfer genes?", `/catalog/${cells.id}`);
    const coverage = Object.fromEntries((await questionTrends(db).trends({})).themes.map((t) => [t.theme, t.coverage]));
    expect(coverage.Diffusion).toBe("covered");
    expect(coverage.Particles).toBe("partly");
    expect(coverage.Plasmids).toBe("gap");
  });

  it("keeps a theme short even when a question holds one enormous word", async () => {
    const { db, cells, ana } = await setup();
    await ask(db, ana.id, `Why is ${"x".repeat(500)} so odd?`, `/catalog/${cells.id}`);
    expect((await questionTrends(db).trends({})).themes[0].theme!.length).toBeLessThanOrEqual(30);
  });
  it("finds a Subject's Questions by its id, so renaming the Subject or another Subject taking its old title changes nothing", async () => {
    const { db, cells, ana } = await setup();
    await ask(db, ana.id, "Why does osmosis need a membrane?", `/catalog/${cells.id}`);
    const c = catalog(db);
    await c.updateSubject(cells.id, { title: "Cells", level: "" });
    const twin = await c.createSubject({ title: "Cell Biology", level: "" });
    await c.publish(twin.id);
    const own = await questionTrends(db).trends({ subjectId: cells.id });
    expect(own.questions.map((q) => q.text)).toEqual(["Why does osmosis need a membrane?"]);
    expect(own.themes[0].subjectId).toBe(cells.id);
    expect(own.bySubject[0].subjectId).toBe(cells.id);
    expect((await questionTrends(db).trends({ subjectId: twin.id })).total).toBe(0);
  });

  it("leaves the theme empty (null) for a Question with no word to name one, for the page to label", async () => {
    const { db, cells, ana } = await setup();
    await ask(db, ana.id, "Why is it so?", `/catalog/${cells.id}`);
    const trends = await questionTrends(db).trends({});
    expect(trends.questions[0].theme).toBeNull();
    expect(trends.themes[0]).toMatchObject({ theme: null, coverage: "gap" });
  });
  it("compares the period's total with the period before it, as a whole-percent change; none for all time or when nothing came before", async () => {
    const { db, cells, ana } = await setup();
    const now = new Date("2026-12-20T12:00:00Z");
    const daysAgo = (d: number) => new Date(now.getTime() - d * 86_400_000);
    const path = `/catalog/${cells.id}`;
    // this week: 3; the week before: 2 (one of them only just inside it); before that: 1
    for (const d of [1, 2, 6]) await ask(db, ana.id, `What is a cell wall ${d}?`, path, daysAgo(d));
    for (const d of [8, 13.9]) await ask(db, ana.id, `What is a vacuole ${d}?`, path, daysAgo(d));
    await ask(db, ana.id, "What is a ribosome?", path, daysAgo(14.1));
    const trends = questionTrends(db, () => now);
    expect((await trends.trends({ period: "week" })).change).toBe(50);
    expect((await trends.trends({ period: "month" })).change).toBeNull(); // all six this month, nothing the month before
    expect((await trends.trends({ period: "all" })).change).toBeNull();
    expect((await trends.trends({ period: "week", subjectId: cells.id })).change).toBe(50);

    await ask(db, ana.id, "What is a nucleus?", path, daysAgo(40));
    await ask(db, ana.id, "What is a lysosome?", path, daysAgo(45));
    await ask(db, ana.id, "What is a centriole?", path, daysAgo(50));
    await ask(db, ana.id, "What is a plastid?", path, daysAgo(55));
    await ask(db, ana.id, "What is a vesicle?", path, daysAgo(58));
    await ask(db, ana.id, "What is a flagellum?", path, daysAgo(59));
    await ask(db, ana.id, "What is a cilium?", path, daysAgo(59.5));
    expect((await trends.trends({ period: "month" })).change).toBe(-14); // 6 against 7
  });
});
