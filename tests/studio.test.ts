import { describe, expect, it } from "vitest";
import { openCheckDatabase } from "@/db/database";
import { migrate } from "@/db/migrate";
import { standInOutside } from "@/server/outside/stand-ins";
import { studio, studioOpen, STUDIO_LOCAL_HEADER } from "@/studio";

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
