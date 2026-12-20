import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { newId, type Database } from "./db/database";
import type { Mailer } from "./services";
import type { Person } from "./people";
import { LABELS } from "./i18n/labels";
import { MIN_PASSWORD_LENGTH } from "./join-code";

const scrypt = promisify(scryptCb) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

const RESET_VALID_MS = 60 * 60 * 1000;

/** A password kept only as a salted scrypt hash: "scrypt$salt$hash", both base64url. */
export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString("base64url")}$${(await scrypt(password, salt, 32)).toString("base64url")}`;
}

export async function passwordMatches(password: string, stored: string | null): Promise<boolean> {
  const [kind, salt, hash] = (stored ?? "").split("$");
  if (kind !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64url");
  const got = await scrypt(password, Buffer.from(salt, "base64url"), expected.length);
  return timingSafeEqual(got, expected);
}

const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");
const COLUMNS = "id, email, name, role, language";

/** Makes a Student account with a password; undefined when the email already has an account. */
export async function createStudent(db: Database, input: { name: string; email: string; password: string }): Promise<Person | undefined> {
  return (
    await db.query<Person>(
      `INSERT INTO people (id, email, name, role, password_hash) VALUES ($1, $2, $3, 'Student', $4) ON CONFLICT (email) DO NOTHING RETURNING ${COLUMNS}`,
      [newId(), input.email.trim().toLowerCase(), input.name, await hashPassword(input.password)],
    )
  )[0];
}

export type ResetResult = { ok: true; person: Person } | { ok: false; error: "passwordTooShort" | "resetLinkInvalid" };

/**
 * Student accounts: signing in with email and password, and resetting a forgotten password
 * by an emailed link. Only Students have a password; the Teacher never signs in with one.
 */
export function studentAccounts(db: Database, mailer: Mailer, opts: { now?: () => Date } = {}) {
  const now = opts.now ?? (() => new Date());
  const student = async (email: string) =>
    (
      await db.query<Person & { password_hash: string | null }>(`SELECT ${COLUMNS}, password_hash FROM people WHERE email = $1 AND role = 'Student'`, [
        String(email ?? "").trim().toLowerCase(),
      ])
    )[0];

  return {
    /** The Student with this email and password; nobody otherwise. */
    async signIn(email: string, password: string): Promise<Person | undefined> {
      const found = await student(email);
      if (!found || !(await passwordMatches(String(password ?? ""), found.password_hash))) return undefined;
      const { password_hash: _, ...person } = found;
      return person;
    },

    /** Emails a reset link to the Student with this email; for anyone else nothing happens, and nothing says so. */
    async requestReset(email: string, origin: string): Promise<void> {
      const found = await student(email);
      if (!found) return;
      const token = randomBytes(32).toString("base64url");
      await db.query("INSERT INTO password_resets (token_hash, person_id, expires_at) VALUES ($1, $2, $3)", [
        tokenHash(token),
        found.id,
        new Date(now().getTime() + RESET_VALID_MS),
      ]);
      const t = LABELS[found.language];
      const link = `${origin.replace(/\/$/, "")}/reset-password?token=${token}`;
      await mailer.send({ to: found.email, subject: t.resetEmailSubject, text: `${t.resetEmailText}\n\n${link}\n` });
    },

    /** Sets a new password with a reset link's token; each link works once, within the hour. */
    async resetPassword(token: string, password: string): Promise<ResetResult> {
      const hash = tokenHash(String(token ?? ""));
      const row = (await db.query<{ person_id: string; expires_at: Date; used: boolean }>("SELECT person_id, expires_at, used FROM password_resets WHERE token_hash = $1", [hash]))[0];
      if (!row || row.used || new Date(row.expires_at).getTime() <= now().getTime()) return { ok: false, error: "resetLinkInvalid" };
      if (String(password ?? "").length < MIN_PASSWORD_LENGTH) return { ok: false, error: "passwordTooShort" };
      const claimed = await db.query("UPDATE password_resets SET used = true WHERE token_hash = $1 AND NOT used RETURNING 1", [hash]);
      if (!claimed.length) return { ok: false, error: "resetLinkInvalid" };
      const person = (await db.query<Person>(`UPDATE people SET password_hash = $2 WHERE id = $1 AND role = 'Student' RETURNING ${COLUMNS}`, [row.person_id, await hashPassword(password)]))[0];
      return person ? { ok: true, person } : { ok: false, error: "resetLinkInvalid" };
    },
  };
}
