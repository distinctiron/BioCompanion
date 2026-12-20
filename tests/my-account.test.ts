import { describe, expect, it } from "vitest";
import { openCheckDatabase } from "@/db/database";
import { migrate } from "@/db/migrate";
import { classes } from "@/class";
import { joining } from "@/joining";
import { studentAccounts } from "@/student-accounts";
import { catalog } from "@/catalog";
import { exercises, exerciseInput } from "@/exercises";
import { flags } from "@/flags";
import { shortAnswerMarker } from "@/marking";
import { assistant } from "@/assistant";
import { people } from "@/people";
import { standInOutside } from "@/server/outside/stand-ins";
import { myAccount } from "@/my-account";
import { roster } from "@/roster";
import type { Email, EmailMessage } from "@/services";

const DAY = 24 * 60 * 60 * 1000;

async function setup() {
  const db = await openCheckDatabase({ seed: false });
  await migrate(db);
  const klass = await classes(db).create({ name: "Biology 2.g", level: "2.g" });
  const sent: EmailMessage[] = [];
  const mailer: Email = { async send(e) { sent.push(e); } };
  let clock = new Date();
  const now = () => new Date(clock);
  const made = await joining(db).signUp(
    { code: klass.joinCode, firstName: "Maya", lastName: "Patel", email: "maya@school.example", password: "photosynthesis", confirm: "photosynthesis", agreed: true },
    "1.2.3.4",
  );
  if (!made.ok) throw new Error("no sign-up");
  const so = standInOutside();
  const x = exercises(db, shortAnswerMarker(so.outside.ai));
  const c = catalog(db);
  const s = await c.createSubject({ title: "Cells", level: "" });
  await c.publish(s.id);
  const m = await c.addModule(s.id, { name: "Energy", summary: "" });
  const input = exerciseInput({ title: "Why ATP", type: "short-answer", prompt: "What does the mitochondrion do?", modelAnswer: "It makes ATP", points: "1" });
  if (!input.ok) throw new Error(input.error);
  const e = (await x.create({ moduleId: m.id }, input.value))!;
  await x.publish(e.id);
  const ai = assistant(db, so.outside.ai, now);
  return {
    db, sent, maya: made.person, x, e, ai, now,
    account: myAccount(db, mailer, now),
    accounts: studentAccounts(db, mailer),
    later: (ms: number) => { clock = new Date(clock.getTime() + ms); },
  };
}

describe("my account", () => {
  it("shows the profile with the Class and the join date", async () => {
    const { account, maya } = await setup();
    const p = await account.profile(maya.id);
    expect(p).toMatchObject({ name: "Maya Patel", email: "maya@school.example", className: "Biology 2.g" });
    expect(p?.joinedAt).toBeInstanceOf(Date);
  });

  it("corrects the name, but never to an empty one, and never changes the email", async () => {
    const { account, maya } = await setup();
    expect(await account.rename(maya.id, "  Maya K. Patel ")).toBe("saved");
    expect(await account.rename(maya.id, "   ")).toBe("nameEmpty");
    expect(await account.profile(maya.id)).toMatchObject({ name: "Maya K. Patel", email: "maya@school.example" });
  });

  it("changes the password only with the current one, to one of 8 or more", async () => {
    const { account, accounts, maya } = await setup();
    expect(await account.changePassword(maya.id, "wrong-password", "chlorophyll-9")).toBe("wrongPassword");
    expect(await account.changePassword(maya.id, "photosynthesis", "short")).toBe("passwordTooShort");
    expect(await account.changePassword(maya.id, "photosynthesis", "chlorophyll-9")).toBe("saved");
    expect(await accounts.signIn("maya@school.example", "photosynthesis")).toBeUndefined();
    expect((await accounts.signIn("maya@school.example", "chlorophyll-9"))?.id).toBe(maya.id);
  });

  it("downloads the account details, Attempts, Flags and Conversations, and nobody else's", async () => {
    const { db, account, maya, x, e, ai } = await setup();
    await x.submit(maya.id, e.id, { answer: "It stores water" });
    await flags(db).flag(maya.id, e.id, "I meant energy");
    await ai.ask(maya.id, { text: "What is osmosis?", path: "/catalog" });
    const other = await people(db).findOrCreate({ email: "other@school.example", name: "Other One", role: "Student" });
    await x.submit(other.id, e.id, { answer: "Secret answer of someone else" });
    const data = await account.download(maya.id);
    const text = JSON.stringify(data);
    expect(data.account).toMatchObject({ name: "Maya Patel", email: "maya@school.example", language: "en" });
    expect(data.attempts).toHaveLength(1);
    expect(data.attempts[0]).toMatchObject({ exercise: "Why ATP", subject: "Cells" });
    expect(JSON.stringify(data.attempts[0].answers)).toContain("It stores water");
    expect(data.flags).toEqual([expect.objectContaining({ exercise: "Why ATP", note: "I meant energy", status: "waiting" })]);
    expect(data.conversations[0].messages[0]).toMatchObject({ role: "user", content: "What is osmosis?" });
    expect(text).not.toContain("Secret answer");
    expect(text).not.toContain("password");
  });

  it("deletes the account only when confirmed with DELETE; the job then removes its Attempts and Flags, and Conversations are gone", async () => {
    const { db, account, accounts, maya, x, e, ai } = await setup();
    await x.submit(maya.id, e.id, { answer: "It stores water" });
    await flags(db).flag(maya.id, e.id, "");
    await ai.ask(maya.id, { text: "What is osmosis?", path: "/catalog" });
    expect(await account.deleteAccount(maya.id, "delete please")).toBe("notConfirmed");
    expect(await people(db).byId(maya.id)).toBeDefined();
    expect(await account.deleteAccount(maya.id, " DELETE ")).toBe("deleted");
    expect(await people(db).byId(maya.id)).toBeUndefined();
    expect(await accounts.signIn("maya@school.example", "photosynthesis")).toBeUndefined();
    await account.runRetention();
    expect(await x.latest(maya.id, e.id)).toBeUndefined();
    expect(await flags(db).forStudent(maya.id)).toEqual([]);
    expect(await ai.conversations(maya.id)).toEqual([]);
  });

  it("warns an account unused for 11 months by email, and deletes it a month later unless it is used", async () => {
    const { db, account, sent, maya, later } = await setup();
    later(300 * DAY);
    expect(await account.runRetention()).toMatchObject({ warned: 0, deleted: 0 });
    later(36 * DAY); // 11 months and a bit without use
    expect(await account.runRetention()).toMatchObject({ warned: 1, deleted: 0 });
    expect(sent.map((m) => m.to)).toEqual(["maya@school.example"]);
    expect(sent[0].text).toMatch(/month/);
    // running again sends no second warning
    expect(await account.runRetention()).toMatchObject({ warned: 0, deleted: 0 });
    later(20 * DAY); // 12 months unused, but the warning is not yet a month old
    expect(await account.runRetention()).toMatchObject({ deleted: 0 });
    later(11 * DAY);
    expect(await account.runRetention()).toMatchObject({ deleted: 1 });
    expect(await people(db).byId(maya.id)).toBeUndefined();
  });

  it("keeps an account that is used again after the warning", async () => {
    const { db, account, maya, later, now } = await setup();
    later(340 * DAY);
    await account.runRetention();
    await roster(db).markActive(maya.id, now());
    later(40 * DAY);
    expect(await account.runRetention()).toMatchObject({ deleted: 0 });
    expect(await people(db).byId(maya.id)).toBeDefined();
  });

  it("never warns or deletes the Teacher", async () => {
    const { db, account, sent, later } = await setup();
    const teacher = await people(db).findOrCreate({ email: "teacher@school.example", name: "T", role: "Teacher" });
    later(800 * DAY);
    await account.runRetention();
    later(40 * DAY);
    await account.runRetention();
    expect(await people(db).byId(teacher.id)).toBeDefined();
    expect(sent.map((m) => m.to)).not.toContain("teacher@school.example");
  });
});
