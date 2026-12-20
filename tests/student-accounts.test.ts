import { describe, expect, it } from "vitest";
import { openCheckDatabase } from "@/db/database";
import { migrate } from "@/db/migrate";
import { classes } from "@/class";
import { joining } from "@/joining";
import { studentAccounts } from "@/student-accounts";
import { people } from "@/people";
import type { Email, EmailMessage } from "@/services";

async function fresh() {
  const db = await openCheckDatabase({ seed: false });
  await migrate(db);
  const klass = await classes(db).create({ name: "Biology 2.g", level: "2.g" });
  const sent: EmailMessage[] = [];
  const mailer: Email = { async send(e) { sent.push(e); } };
  return { db, klass, sent, join: joining(db), accounts: studentAccounts(db, mailer) };
}

const form = (code: string, over: Record<string, unknown> = {}) => ({
  code, firstName: "Maya", lastName: "Patel", email: "Maya@School.example", password: "photosynthesis", confirm: "photosynthesis", agreed: true, ...over,
});

describe("signing up with the Join code", () => {
  it("makes a Student account with no email to confirm, who can sign in with the password", async () => {
    const { klass, join, accounts } = await fresh();
    const made = await join.signUp(form(klass.joinCode), "1.2.3.4");
    expect(made).toMatchObject({ ok: true, person: { name: "Maya Patel", email: "maya@school.example", role: "Student" } });
    expect((await accounts.signIn("maya@school.example", "photosynthesis"))?.name).toBe("Maya Patel");
    expect(await accounts.signIn("maya@school.example", "wrong")).toBeUndefined();
  });
  it("is refused with a wrong, reset or closed code", async () => {
    const { db, klass, join } = await fresh();
    expect(await join.signUp(form("ZZZZZZZZ"), "1.2.3.4")).toEqual({ ok: false, error: "wrong" });
    await classes(db).update({ name: "B", level: "1", joiningClosesOn: null, joiningClosed: true });
    expect(await join.signUp(form(klass.joinCode), "1.2.3.4")).toEqual({ ok: false, error: "closed" });
    await classes(db).resetCode();
    expect(await join.signUp(form(klass.joinCode), "1.2.3.4")).toEqual({ ok: false, error: "reset" });
  });
  it("asks for every field, a password of 8 or more that matches, and agreement", async () => {
    const { klass, join } = await fresh();
    expect(await join.signUp(form(klass.joinCode, { lastName: " " }), "a")).toEqual({ ok: false, error: "fillEveryField" });
    expect(await join.signUp(form(klass.joinCode, { email: "not-an-email" }), "a")).toEqual({ ok: false, error: "badEmail" });
    expect(await join.signUp(form(klass.joinCode, { password: "short", confirm: "short" }), "a")).toEqual({ ok: false, error: "passwordTooShort" });
    expect(await join.signUp(form(klass.joinCode, { confirm: "different" }), "a")).toEqual({ ok: false, error: "passwordsDiffer" });
    expect(await join.signUp(form(klass.joinCode, { agreed: false }), "a")).toEqual({ ok: false, error: "mustAgree" });
  });
  it("never takes over an existing account, the Teacher's included", async () => {
    const { db, klass, join, accounts } = await fresh();
    await people(db).findOrCreate({ email: "teacher@school.example", name: "T", role: "Teacher" });
    expect(await join.signUp(form(klass.joinCode, { email: "teacher@school.example" }), "a")).toEqual({ ok: false, error: "emailTaken" });
    expect(await accounts.signIn("teacher@school.example", "photosynthesis")).toBeUndefined();
    await join.signUp(form(klass.joinCode), "a");
    expect(await join.signUp(form(klass.joinCode, { firstName: "Other" }), "a")).toEqual({ ok: false, error: "emailTaken" });
  });
});

describe("resetting a forgotten password", () => {
  it("emails a link that sets a new password once", async () => {
    const { klass, join, accounts, sent } = await fresh();
    await join.signUp(form(klass.joinCode), "a");
    await accounts.requestReset("MAYA@school.example", "https://bio.example");
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe("maya@school.example");
    const link = sent[0].text.match(/https:\/\/bio\.example\/reset-password\?token=\S+/)![0];
    const token = new URL(link).searchParams.get("token")!;
    expect(await accounts.resetPassword(token, "short")).toEqual({ ok: false, error: "passwordTooShort" });
    expect(await accounts.resetPassword(token, "mitochondria")).toMatchObject({ ok: true });
    expect(await accounts.signIn("maya@school.example", "photosynthesis")).toBeUndefined();
    expect((await accounts.signIn("maya@school.example", "mitochondria"))?.name).toBe("Maya Patel");
    expect(await accounts.resetPassword(token, "another-one")).toEqual({ ok: false, error: "resetLinkInvalid" });
  });
  it("sends nothing for an unknown email or the Teacher, and does not say so", async () => {
    const { db, accounts, sent } = await fresh();
    await people(db).findOrCreate({ email: "teacher@school.example", name: "T", role: "Teacher" });
    await accounts.requestReset("nobody@school.example", "https://bio.example");
    await accounts.requestReset("teacher@school.example", "https://bio.example");
    expect(sent).toHaveLength(0);
  });
  it("a link older than an hour no longer works", async () => {
    const { db, klass, join, sent } = await fresh();
    let now = new Date("2026-12-19T10:00:00Z");
    const accounts = studentAccounts(db, { async send(e) { sent.push(e); } }, { now: () => now });
    await join.signUp(form(klass.joinCode), "a");
    await accounts.requestReset("maya@school.example", "https://bio.example");
    const token = new URL(sent[0].text.match(/https:\S+/)![0]).searchParams.get("token")!;
    now = new Date("2026-12-19T11:01:00Z");
    expect(await accounts.resetPassword(token, "mitochondria")).toEqual({ ok: false, error: "resetLinkInvalid" });
  });
});
