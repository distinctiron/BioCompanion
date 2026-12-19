import { createHash } from "node:crypto";
import type { Database } from "./db/database";
import { classes, joiningOpen } from "./class";
import { createStudent, MIN_PASSWORD_LENGTH } from "./student-accounts";
import type { Person } from "./people";

/** Why a Join code was not accepted. */
export type Refusal = "wrong" | "reset" | "closed" | "tooMany";
export type CodeCheck = { ok: true; code: string; className: string; level: string; teacherName: string | null } | { ok: false; reason: Refusal };

export type SignUpError = Refusal | "fillEveryField" | "badEmail" | "passwordTooShort" | "passwordsDiffer" | "mustAgree" | "emailTaken";
export type SignUpForm = { code: string; firstName: string; lastName: string; email: string; password: string; confirm: string; agreed: boolean };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Wrong codes one address may try in an hour; the next is refused. */
export const MISSES_PER_HOUR = 20;

/** A code as a person types it: any case, with spaces or dashes. */
export function normaliseCode(typed: string): string {
  return typed.toUpperCase().replace(/[\s-]/g, "");
}

const hashAddress = (address: string) => createHash("sha256").update(address).digest("hex");

/**
 * Joining the Class: whether a Join code lets someone in, and refusing an address that
 * guesses. `address` is where the request came from; only a hash of it is kept.
 */
export function joining(db: Database) {
  return {
    async check(typed: string, address: string, today?: string): Promise<CodeCheck> {
      const who = hashAddress(address);
      const [{ n }] = await db.query<{ n: number }>(
        "SELECT count(*)::int AS n FROM join_code_misses WHERE address_hash = $1 AND at > now() - interval '1 hour'",
        [who],
      );
      if (n >= MISSES_PER_HOUR) return { ok: false, reason: "tooMany" };
      const code = normaliseCode(typed);
      const klass = await classes(db).get();
      if (klass && code === klass.joinCode) {
        if (!joiningOpen(klass, today)) return { ok: false, reason: "closed" };
        const teacher = await db.query<{ name: string }>("SELECT name FROM people WHERE role = 'Teacher' ORDER BY created_at LIMIT 1");
        return { ok: true, code, className: klass.name, level: klass.level, teacherName: teacher[0]?.name ?? null };
      }
      await db.query("INSERT INTO join_code_misses (address_hash) VALUES ($1)", [who]);
      const former = await db.query("SELECT 1 FROM former_join_codes WHERE code = $1", [code]);
      return { ok: false, reason: former.length ? "reset" : "wrong" };
    },

    /**
     * Makes a Student account from SignUp, when the Join code lets them in. There is no
     * email to confirm, and no way to any role but Student.
     */
    async signUp(form: SignUpForm, address: string, today?: string): Promise<{ ok: true; person: Person } | { ok: false; error: SignUpError }> {
      const text = (v: unknown) => (typeof v === "string" ? v : "");
      const firstName = text(form.firstName).trim();
      const lastName = text(form.lastName).trim();
      const email = text(form.email).trim().toLowerCase();
      const password = text(form.password);
      const code = await this.check(text(form.code), address, today);
      if (!code.ok) return { ok: false, error: code.reason };
      if (!firstName || !lastName || !email || !password) return { ok: false, error: "fillEveryField" };
      if (!EMAIL.test(email)) return { ok: false, error: "badEmail" };
      if (password.length < MIN_PASSWORD_LENGTH) return { ok: false, error: "passwordTooShort" };
      if (password !== form.confirm) return { ok: false, error: "passwordsDiffer" };
      if (form.agreed !== true) return { ok: false, error: "mustAgree" };
      const person = await createStudent(db, { name: `${firstName} ${lastName}`, email, password });
      return person ? { ok: true, person } : { ok: false, error: "emailTaken" };
    },
  };
}

/**
 * Where a request came from. On Vercel the platform sets x-forwarded-for itself, so a
 * client cannot choose its own address there.
 */
export function requestAddress(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0].trim() || headers.get("x-real-ip")?.trim() || "unknown";
}
