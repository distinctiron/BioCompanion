import type { Database } from "./db/database";
import type { Mailer } from "./services";
import type { Lang } from "./i18n/labels";
import { LABELS } from "./i18n/labels";
import { MIN_PASSWORD_LENGTH } from "./join-code";
import { hashPassword, passwordMatches } from "./student-accounts";

const DAY_MS = 24 * 60 * 60 * 1000;
/** A warning goes out after 11 months unused; the account goes at 12, once the warning is a month old. */
const WARN_AFTER_MONTHS = 11;
const DELETE_AFTER_MONTHS = 12;
const WARNING_NOTICE_MS = 30 * DAY_MS;

export type Profile = { name: string; email: string; language: Lang; className: string | null; joinedAt: Date };
export type SaveOutcome = "saved" | "nameEmpty" | "wrongPassword" | "passwordTooShort";
export type MyData = {
  account: { name: string; email: string; language: Lang; className: string | null; joinedAt: string; lastActiveAt: string | null };
  attempts: { exercise: string; subject: string; answers: unknown; score: number | null; awaitingMarking: boolean; at: string }[];
  flags: { exercise: string; note: string; status: string; teacherComment: string; at: string }[];
  conversations: { startedAt: string; updatedAt: string; askedFrom: string; messages: { role: string; content: string; at: string }[] }[];
};
export type RetentionRun = { warned: number; deleted: number; purgedAttempts: number };

const iso = (d: Date | string | null) => (d === null ? null : new Date(d).toISOString());
const monthsBefore = (d: Date, months: number) => {
  const c = new Date(d);
  c.setUTCMonth(c.getUTCMonth() - months);
  return c;
};

/**
 * My account: a Student's own profile, name and password, the download of everything the app
 * holds about them, and deleting the account. Also the retention the scheduled job runs: the
 * Attempts of deleted accounts are removed, and accounts unused for 12 months are deleted after
 * a warning email a month before. Only Student accounts are touched; the Teacher's never.
 */
export function myAccount(db: Database, mailer: Mailer, now: () => Date = () => new Date()) {
  const student = async (id: string) =>
    (
      await db.query<{ name: string; email: string; language: Lang; created_at: string; last_active_at: string | null; password_hash: string | null }>(
        "SELECT name, email, language, created_at, last_active_at, password_hash FROM people WHERE id = $1 AND role = 'Student'",
        [id],
      )
    )[0];
  const className = async () => (await db.query<{ name: string }>("SELECT name FROM class LIMIT 1"))[0]?.name ?? null;

  /** Removes the Attempts (with their Flags) and Lesson opens of accounts that no longer exist. */
  const purgeLeftovers = async () => {
    const gone = await db.query("DELETE FROM attempts a WHERE NOT EXISTS (SELECT 1 FROM people p WHERE p.id = a.person_id) RETURNING a.id");
    await db.query("DELETE FROM lesson_opens o WHERE NOT EXISTS (SELECT 1 FROM people p WHERE p.id = o.person_id)");
    return gone.length;
  };

  return {
    async profile(id: string): Promise<Profile | undefined> {
      const s = await student(id);
      if (!s) return undefined;
      return { name: s.name, email: s.email, language: s.language, className: await className(), joinedAt: new Date(s.created_at) };
    },

    /** Corrects the name. The school email is never changed here. */
    async rename(id: string, name: string): Promise<SaveOutcome> {
      const clean = String(name ?? "").trim().replace(/\s+/g, " ").slice(0, 200);
      if (!clean) return "nameEmpty";
      await db.query("UPDATE people SET name = $2 WHERE id = $1 AND role = 'Student'", [id, clean]);
      return "saved";
    },

    /** Changes the password, only with the current one. */
    async changePassword(id: string, current: string, next: string): Promise<SaveOutcome> {
      const s = await student(id);
      if (!s || !(await passwordMatches(String(current ?? ""), s.password_hash))) return "wrongPassword";
      if (String(next ?? "").length < MIN_PASSWORD_LENGTH) return "passwordTooShort";
      await db.query("UPDATE people SET password_hash = $2 WHERE id = $1 AND role = 'Student'", [id, await hashPassword(next)]);
      return "saved";
    },

    /** Everything the app holds about the Student: account details, Attempts, Flags and Conversations. */
    async download(id: string): Promise<MyData> {
      const s = await student(id);
      if (!s) throw new Error("No such Student");
      const attempts = await db.query<{ title: string; subject: string; answers: unknown; score: number; awaiting: boolean; at: string }>(
        `SELECT e.title, s.title AS subject, a.answers, a.score, a.awaiting, a.at FROM attempts a
         JOIN exercises e ON e.id = a.exercise_id JOIN modules m ON m.id = e.module_id JOIN subjects s ON s.id = m.subject_id
         WHERE a.person_id = $1 ORDER BY a.at, a.id`,
        [id],
      );
      const flagRows = await db.query<{ title: string; note: string; status: string; comment: string; created_at: string }>(
        `SELECT e.title, f.note, f.status, f.comment, f.created_at FROM flags f
         JOIN attempts a ON a.id = f.attempt_id JOIN exercises e ON e.id = a.exercise_id
         WHERE a.person_id = $1 ORDER BY f.created_at, f.id`,
        [id],
      );
      const conversations = await db.query<{ id: string; page_label: string; started_at: string; updated_at: string }>(
        "SELECT id, page_label, started_at, updated_at FROM conversations WHERE person_id = $1 ORDER BY started_at, id",
        [id],
      );
      const messages = await db.query<{ conversation_id: string; role: string; content: string; at: string }>(
        `SELECT m.conversation_id, m.role, m.content, m.at FROM conversation_messages m
         JOIN conversations c ON c.id = m.conversation_id WHERE c.person_id = $1 ORDER BY m.seq`,
        [id],
      );
      return {
        account: { name: s.name, email: s.email, language: s.language, className: await className(), joinedAt: iso(s.created_at)!, lastActiveAt: iso(s.last_active_at) },
        attempts: attempts.map((a) => ({ exercise: a.title, subject: a.subject, answers: a.answers, score: a.awaiting ? null : a.score, awaitingMarking: a.awaiting, at: iso(a.at)! })),
        flags: flagRows.map((f) => ({ exercise: f.title, note: f.note, status: f.status, teacherComment: f.comment, at: iso(f.created_at)! })),
        conversations: conversations.map((c) => ({
          startedAt: iso(c.started_at)!,
          updatedAt: iso(c.updated_at)!,
          askedFrom: c.page_label,
          messages: messages.filter((m) => m.conversation_id === c.id).map((m) => ({ role: m.role, content: m.content, at: iso(m.at)! })),
        })),
      };
    },

    /**
     * Deletes the Student's account when `confirmation` is DELETE: they can no longer sign in and
     * leave the Class, and their Conversations go with it. Their Attempts are removed by the next
     * run of the scheduled job (runRetention), well within 30 days.
     */
    async deleteAccount(id: string, confirmation: string): Promise<"deleted" | "notConfirmed"> {
      if (String(confirmation ?? "").trim() !== "DELETE") return "notConfirmed";
      await db.query("DELETE FROM people WHERE id = $1 AND role = 'Student'", [id]);
      return "deleted";
    },

    /** The daily scheduled job: purges what deleted accounts left, warns and deletes unused accounts. */
    async runRetention(): Promise<RetentionRun> {
      const at = now();
      // Each warning is noted only once it is sent, so a failed send is tried again on the next run
      // and nobody is deleted without one.
      const toWarn = await db.query<{ id: string; email: string; language: Lang }>(
        `SELECT id, email, language FROM people
         WHERE role = 'Student' AND coalesce(last_active_at, created_at) <= $1
           AND (inactivity_warned_at IS NULL OR inactivity_warned_at < coalesce(last_active_at, created_at))`,
        [monthsBefore(at, WARN_AFTER_MONTHS)],
      );
      for (const p of toWarn) {
        const t = LABELS[p.language] ?? LABELS.en;
        await mailer.send({ to: p.email, subject: t.inactiveWarningSubject, text: t.inactiveWarningText });
        await db.query("UPDATE people SET inactivity_warned_at = $2 WHERE id = $1", [p.id, at]);
      }
      const deleted = await db.query(
        `DELETE FROM people
         WHERE role = 'Student' AND coalesce(last_active_at, created_at) <= $1
           AND inactivity_warned_at IS NOT NULL AND inactivity_warned_at >= coalesce(last_active_at, created_at) AND inactivity_warned_at <= $2
         RETURNING id`,
        [monthsBefore(at, DELETE_AFTER_MONTHS), new Date(at.getTime() - WARNING_NOTICE_MS)],
      );
      return { warned: toWarn.length, deleted: deleted.length, purgedAttempts: await purgeLeftovers() };
    },
  };
}
