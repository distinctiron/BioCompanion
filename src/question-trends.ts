import type { Database } from "./db/database";
import { catalog } from "./catalog";
import type { Period } from "./class-progress";

/** How many days each period reaches back; all time has no limit. */
const DAYS: Record<Period, number | null> = { week: 7, month: 30, all: null };
const DAY_MS = 86_400_000;
/** A theme is a word, shown at most this long. */
const MAX_THEME = 30;

/** Words too common to name a theme, in English and Danish. */
const STOP = new Set(
  ("what which where when whom whose that this these those with from have does their there about into than then them they will would could should "
    + "your yours also just very much many some more most only other like need explain tell mean means how why who "
    + "hvad hvor hvordan hvorfor hvem hvilken hvilke hvis kan skal det den de er har jeg mig dig ikke noget nogle forklar fra med som til om og").split(" "),
);

export type Coverage = "covered" | "partly" | "gap";
/** One Question as asked, with how often, and where from. Never who asked it. */
export type TrendQuestion = { text: string; count: number; subject: string | null; subjectId: string | null; lesson: string | null; theme: string | null };
/** A group of related Questions in one Subject: the theme, how many were asked, and whether a Published Lesson covers it. */
/** `theme` is null for Questions with no word to name a theme. */
export type Theme = { theme: string | null; subject: string | null; subjectId: string | null; count: number; coverage: Coverage; questions: string[] };
export type Trends = {
  total: number;
  /** The total against the period of the same length just before it, as a whole-percent change; null for all time, or when nothing was asked then. */
  change: number | null;
  questions: TrendQuestion[];
  themes: Theme[];
  bySubject: { subject: string | null; subjectId: string | null; count: number }[];
};

/** A Question asked from a Subject that has since been deleted leaves trends (its Conversation stays the Student's). */
const KEPT_SUBJECT = "(c.page_subject_id IS NULL OR EXISTS (SELECT 1 FROM subjects s WHERE s.id = c.page_subject_id))";

type Row = { content: string; page_subject: string | null; page_subject_id: string | null; page_kind: string | null; page_title: string | null };

const normal = (text: string) => text.toLowerCase().replace(/[?!.\s]+/g, " ").trim();
const words = (text: string) => (text.toLowerCase().match(/\p{L}{4,}/gu) ?? []).filter((w) => !STOP.has(w));
const titled = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);

/**
 * What the Teacher learns from the Questions Students asked the Assistant: read from the Conversations that are
 * kept (so a deleted or expired one drops out, and a blocked text, never stored, never shows), grouped by the
 * Subject and Lesson they were asked from and by theme. Nothing here carries who asked.
 */
export function questionTrends(db: Database, now: () => Date = () => new Date()) {
  return {
    async trends(filter: { subjectId?: string; period?: Period }): Promise<Trends> {
      const days = DAYS[filter.period ?? "all"];
      const since = days === null ? null : new Date(now().getTime() - days * DAY_MS).toISOString();
      const c = catalog(db);
      const subjects = await c.published();
      // A Subject is known by its id; its name is the one it has now, or, once it is no longer Published, the one it had then.
      const titleOf = (id: string | null) => subjects.find((s) => s.id === id)?.title ?? null;
      if (filter.subjectId && !titleOf(filter.subjectId)) return { total: 0, change: null, questions: [], themes: [], bySubject: [] };
      const rows = (
        await db.query<Row>(
          `SELECT m.content, c.page_subject, c.page_subject_id, c.page_kind, c.page_title
           FROM conversation_messages m JOIN conversations c ON c.id = m.conversation_id
           WHERE m.role = 'user' AND ($1::timestamptz IS NULL OR m.at >= $1) AND ($2::uuid IS NULL OR c.page_subject_id = $2) AND ${KEPT_SUBJECT}`,
          [since, filter.subjectId ?? null],
        )
      );

      let change: number | null = null;
      if (days !== null) {
        const before = new Date(now().getTime() - 2 * days * DAY_MS).toISOString();
        const [{ n }] = await db.query<{ n: number | string }>(
          `SELECT count(*) AS n FROM conversation_messages m JOIN conversations c ON c.id = m.conversation_id
           WHERE m.role = 'user' AND m.at >= $1 AND m.at < $2 AND ($3::uuid IS NULL OR c.page_subject_id = $3) AND ${KEPT_SUBJECT}`,
          [before, since, filter.subjectId ?? null],
        );
        const previous = Number(n);
        if (previous > 0) change = Math.round(((rows.length - previous) * 100) / previous);
      }

      // How often each distinct text was asked from each place.
      const asked = new Map<string, { text: string; count: number; subject: string | null; subjectId: string | null; lesson: string | null }>();
      for (const r of rows) {
        const lesson = r.page_kind === "lesson" ? r.page_title : null;
        const subjectId = r.page_subject_id;
        const subject = titleOf(subjectId) ?? r.page_subject;
        const key = `${subjectId ?? subject}\u0000${lesson}\u0000${normal(r.content)}`;
        const found = asked.get(key);
        if (found) found.count += 1;
        else asked.set(key, { text: r.content.trim(), count: 1, subject, subjectId, lesson });
      }
      // A theme is the word most Questions of the Subject share (longer words first among equals).
      const frequency = new Map<string, number>();
      for (const q of asked.values()) for (const w of new Set(words(q.text))) frequency.set(`${q.subject}\u0000${w}`, (frequency.get(`${q.subject}\u0000${w}`) ?? 0) + q.count);
      const themeOf = (q: { text: string; subject: string | null }) => {
        const best = [...new Set(words(q.text))].sort((a, b) => (frequency.get(`${q.subject}\u0000${b}`) ?? 0) - (frequency.get(`${q.subject}\u0000${a}`) ?? 0) || b.length - a.length || a.localeCompare(b))[0];
        return best ? titled(best.slice(0, MAX_THEME)) : null;
      };
      const questions = [...asked.values()].map(({ subjectId, ...q }) => ({ ...q, subjectId, theme: themeOf(q) })).sort((a, b) => b.count - a.count || a.text.localeCompare(b.text));

      const published = await db.query<{ title: string; body: string; subject_id: string }>(
        `SELECT l.published_title AS title, l.published_body AS body, s.id AS subject_id FROM lessons l
         JOIN modules m ON m.id = l.module_id JOIN subjects s ON s.id = m.subject_id WHERE l.status = 'published' AND s.status = 'published'`,
      );
      const coverage = (theme: string | null, subjectId: string | null): Coverage => {
        if (theme === null) return "gap";
        const stem = theme.toLowerCase().slice(0, 6);
        const own = published.filter((l) => l.subject_id === subjectId);
        if (own.some((l) => l.title.toLowerCase().includes(stem))) return "covered";
        return own.some((l) => l.body.toLowerCase().includes(stem)) ? "partly" : "gap";
      };
      const themes = new Map<string, Theme>();
      for (const q of questions) {
        const key = `${q.subjectId ?? q.subject}\u0000${q.theme}`;
        const t = themes.get(key) ?? { theme: q.theme, subject: q.subject, subjectId: q.subjectId, count: 0, coverage: coverage(q.theme, q.subjectId), questions: [] };
        t.count += q.count;
        t.questions.push(q.text);
        themes.set(key, t);
      }
      const bySubject = new Map<string, { subject: string | null; subjectId: string | null; count: number }>();
      for (const q of questions) {
        const key = q.subjectId ?? `\u0000${q.subject}`;
        const s = bySubject.get(key) ?? { subject: q.subject, subjectId: q.subjectId, count: 0 };
        s.count += q.count;
        bySubject.set(key, s);
      }
      return {
        total: rows.length,
        change,
        questions,
        themes: [...themes.values()].sort((a, b) => b.count - a.count || (a.theme ?? "").localeCompare(b.theme ?? "")),
        bySubject: [...bySubject.values()].sort((a, b) => b.count - a.count),
      };
    },
  };
}
