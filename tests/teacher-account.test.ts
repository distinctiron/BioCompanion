import { beforeEach, describe, expect, it } from "vitest";
import { openCheckDatabase, type Database } from "@/db/database";
import { migrate } from "@/db/migrate";
import { teacherAccount } from "@/teacher-account";
import { Outbox, type EmailMessage } from "@/server/outside/email";
import { SoftwarePasskey } from "./support/authenticator";

const site = { origin: "http://localhost:3000" };
const TEACHER = "mette@school.dk";

let db: Database;
let mail: Outbox;
let t: number;
let account: ReturnType<typeof teacherAccount>;

beforeEach(async () => {
  db = await openCheckDatabase({ seed: false });
  await migrate(db);
  mail = new Outbox();
  t = Date.parse("2026-09-01T08:00:00Z");
  account = teacherAccount({ db, email: mail, teacherEmail: TEACHER, now: () => new Date(t) });
});

const linkIn = (text: string) => text.match(/https?:\/\/\S+/)![0];

describe("first start", () => {
  it("emails the Teacher's address a link to register the first passkey, once", async () => {
    await account.firstStart(site);
    await account.firstStart(site);
    const sent = mail.sent();
    expect(sent).toHaveLength(1);
    expect(sent[0].to).toBe(TEACHER);
    expect(linkIn(sent[0].text)).toMatch(/^http:\/\/localhost:3000\/passkeys\/new\?link=/);
  });

  it("when the email could not be sent, the next try sends it, with a link that works", async () => {
    let down = true;
    const resend = { send: (m: EmailMessage) => (down ? Promise.reject(new Error("Resend refused the email (503)")) : mail.send(m)) };
    account = teacherAccount({ db, email: resend, teacherEmail: TEACHER, now: () => new Date(t) });
    await expect(account.firstStart(site)).rejects.toThrow();
    expect(mail.sent()).toHaveLength(0);

    down = false;
    await account.firstStart(site);
    expect(mail.sent()).toHaveLength(1);
    const link = new URL(linkIn(mail.sent()[0].text)).searchParams.get("link")!;
    expect(await account.linkWorks(link)).toBe(true);
  });
});

async function registerWith(device: SoftwarePasskey, who: Parameters<typeof account.register>[0]) {
  const opts = await account.registrationOptions(who, site);
  if (!opts.ok) return opts;
  return account.register(who, device.create(opts.options as never) as never, site);
}

async function setupLink(): Promise<string> {
  await account.firstStart(site);
  return new URL(linkIn(mail.sent().at(-1)!.text)).searchParams.get("link")!;
}

describe("registering a passkey from a link", () => {
  it("works once, and announces the new passkey to the Teacher's address", async () => {
    const link = await setupLink();
    expect(await account.linkWorks(link)).toBe(true);
    expect(await registerWith(new SoftwarePasskey(site.origin), { link })).toEqual({ ok: true });
    const notice = mail.sent().at(-1)!;
    expect(notice.to).toBe(TEACHER);
    expect(notice.subject).toMatch(/passkey was added/i);

    expect(await account.linkWorks(link)).toBe(false);
    expect(await registerWith(new SoftwarePasskey(site.origin), { link })).toEqual({ ok: false, reason: "link-not-valid" });
  });

  it("refuses a made-up link", async () => {
    expect(await registerWith(new SoftwarePasskey(site.origin), { link: "made-up" })).toEqual({ ok: false, reason: "link-not-valid" });
  });

  it("refuses an answer from another site", async () => {
    const link = await setupLink();
    expect(await registerWith(new SoftwarePasskey("https://evil.example"), { link })).toEqual({ ok: false, reason: "not-verified" });
    expect(await account.linkWorks(link)).toBe(true);
  });
});

async function signInWith(device: SoftwarePasskey) {
  const options = await account.signInOptions(site);
  return account.signIn(device.get(options as never) as never, site);
}

describe("signing in with a passkey", () => {
  it("lets in the Teacher with a registered passkey", async () => {
    const device = new SoftwarePasskey(site.origin);
    await registerWith(device, { link: await setupLink() });
    const result = await signInWith(device);
    expect(result.ok && result.person.email).toBe(TEACHER);
    expect(result.ok && (await account.sessionHolds(result.person.id, result.passkeyId))).toBe(true);
  });

  it("refuses a passkey that was never registered", async () => {
    await registerWith(new SoftwarePasskey(site.origin), { link: await setupLink() });
    expect(await signInWith(new SoftwarePasskey(site.origin))).toEqual({ ok: false });
  });

  it("refuses an answer replayed with the same challenge", async () => {
    const device = new SoftwarePasskey(site.origin);
    await registerWith(device, { link: await setupLink() });
    const answer = device.get((await account.signInOptions(site)) as never) as never;
    expect((await account.signIn(answer, site)).ok).toBe(true);
    expect(await account.signIn(answer, site)).toEqual({ ok: false });
  });
});

describe("recovery after a lost device", () => {
  const recoveryLink = () => new URL(linkIn(mail.sent().at(-1)!.text)).searchParams.get("link")!;

  it("emails the Teacher's address a link that registers a new passkey once", async () => {
    expect(await account.requestRecovery(site)).toBe("sent");
    const sent = mail.sent().at(-1)!;
    expect(sent.to).toBe(TEACHER);
    expect(sent.subject).toMatch(/recovery/i);
    const link = recoveryLink();
    const device = new SoftwarePasskey(site.origin);
    expect(await registerWith(device, { link })).toEqual({ ok: true });
    expect((await signInWith(device)).ok).toBe(true);
    expect(await registerWith(new SoftwarePasskey(site.origin), { link })).toEqual({ ok: false, reason: "link-not-valid" });
  });

  it("a link fails after 30 minutes", async () => {
    await account.requestRecovery(site);
    const link = recoveryLink();
    t += 29 * 60_000;
    expect(await account.linkWorks(link)).toBe(true);
    t += 2 * 60_000;
    expect(await account.linkWorks(link)).toBe(false);
    expect(await registerWith(new SoftwarePasskey(site.origin), { link })).toEqual({ ok: false, reason: "link-not-valid" });
  });

  it("is rate limited: the fourth request within an hour is refused and sends nothing", async () => {
    for (let i = 0; i < 3; i++) expect(await account.requestRecovery(site)).toBe("sent");
    const before = mail.sent().length;
    expect(await account.requestRecovery(site)).toBe("too-many");
    expect(mail.sent()).toHaveLength(before);
    t += 61 * 60_000;
    expect(await account.requestRecovery(site)).toBe("sent");
  });
});

describe("managing passkeys", () => {
  async function teacherWithTwoPasskeys() {
    const phone = new SoftwarePasskey(site.origin);
    const laptop = new SoftwarePasskey(site.origin);
    await registerWith(phone, { link: await setupLink() });
    const signedIn = await signInWith(phone);
    if (!signedIn.ok) throw new Error("could not sign in");
    const opts = await account.registrationOptions({ person: signedIn.person }, site);
    if (!opts.ok) throw new Error("no options");
    expect(await account.register({ person: signedIn.person }, laptop.create(opts.options as never) as never, site, "Work laptop")).toEqual({ ok: true });
    return { phone, laptop, teacher: signedIn.person, phoneSession: signedIn.passkeyId };
  }

  it("the signed-in Teacher adds a second passkey and sees both listed", async () => {
    const { teacher } = await teacherWithTwoPasskeys();
    expect(mail.sent().at(-1)!.subject).toMatch(/passkey was added/i);
    expect((await account.passkeys(teacher)).map((p) => p.name)).toEqual(["Passkey 1", "Work laptop"]);
  });

  it("a removed passkey can no longer sign in, its sessions end, and the removal is announced", async () => {
    const { phone, laptop, teacher, phoneSession } = await teacherWithTwoPasskeys();
    const [first] = await account.passkeys(teacher);
    expect(await account.remove(teacher, first.id)).toBe("removed");
    const notice = mail.sent().at(-1)!;
    expect(notice.to).toBe(TEACHER);
    expect(notice.subject).toMatch(/passkey was removed/i);
    expect(await signInWith(phone)).toEqual({ ok: false });
    expect(await account.sessionHolds(teacher.id, phoneSession)).toBe(false);
    expect((await signInWith(laptop)).ok).toBe(true);
  });

  it("keeps the only passkey, so the Teacher is never left without one", async () => {
    const { teacher } = await teacherWithTwoPasskeys();
    const [first, second] = await account.passkeys(teacher);
    await account.remove(teacher, first.id);
    expect(await account.remove(teacher, second.id)).toBe("last");
    expect(await account.passkeys(teacher)).toHaveLength(1);
  });

  it("a Student can neither add nor remove the Teacher's passkeys", async () => {
    const { teacher } = await teacherWithTwoPasskeys();
    const student = { id: "00000000-0000-4000-8000-000000000000", email: "s@school.dk", name: "S", role: "Student" as const, language: "en" as const };
    expect(await account.registrationOptions({ person: student }, site)).toEqual({ ok: false, reason: "not-allowed" });
    const [first] = await account.passkeys(teacher);
    expect(await account.remove(student, first.id)).toBe("not-found");
    expect(await account.passkeys(teacher)).toHaveLength(2);
  });
});
