import Link from "next/link";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { app } from "@/app-context";
import { labels } from "@/i18n/server";
import { catalog } from "@/catalog";
import { flags } from "@/flags";

/** FlaggedAnswers: the Flags still waiting, each read without the Student's name, kept or changed once. */
export default async function FlaggedAnswersPage({ searchParams }: { searchParams: Promise<{ subject?: string; flag?: string }> }) {
  const me = await requireRole("Teacher");
  const { t } = await labels(me);
  const { db } = await app();
  const query = await searchParams;
  const subjects = await catalog(db).published();
  const subjectId = subjects.find((s) => s.id === query.subject)?.id;
  const waiting = await flags(db).waiting(subjectId);
  const open = waiting.find((w) => w.id === query.flag) ?? waiting[0];
  const points = (mark: number, total: number) => `${Math.round((mark * total) / 100 * 10) / 10} ${t.ofWord} ${total}`;
  const href = (id: string) => `/teacher/flagged?${new URLSearchParams({ ...(subjectId ? { subject: subjectId } : {}), flag: id })}`;
  return (
    <Shell person={me} active="/teacher/flagged">
      <div className="page-head">
        <h1>{t.flaggedHeading}</h1>
        <span className="spacer" />
        <form method="get" className="row end">
          <label className="field">{t.showSubject}
            <select name="subject" defaultValue={subjectId ?? ""}>
              <option value="">{t.allSubjects}</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
          </label>
          <button className="btn ghost" type="submit">{t.showButton}</button>
        </form>
      </div>
      <p className="muted intro">{t.flaggedIntro}</p>
      {!open ? <p className="muted">{t.flaggedNone}</p> : (
        <div className="two-up flagged">
          <section className="panel" aria-label={t.flaggedHeading}>
            <ul className="rows">
              {waiting.map((w) => (
                <li key={w.id} className={`row-item${w.id === open.id ? " current" : ""}`}>
                  <Link href={href(w.id)} className="link" aria-current={w.id === open.id ? "true" : undefined}>{w.title}</Link>
                  <span className="muted">{w.subject}{w.lesson ? ` · ${w.lesson}` : ""}</span>
                </li>
              ))}
            </ul>
          </section>
          <section className="panel flag-card" aria-label={open.title}>
            <div className="page-head"><h2>{open.title}</h2><span className="spacer" /><span className="badge warn">{t.flaggedWaitingBadge}</span></div>
            <p>{open.prompt}</p>
            <dl>
              <div><dt>{t.modelAnswerLabel}</dt><dd>{open.modelAnswer}</dd></div>
              <div><dt>{t.studentAnswerLabel}</dt><dd>{open.answer}</dd></div>
              <div><dt>{t.aiMarkLabel}</dt><dd>{points(open.mark, open.points)}{open.reasoning ? ` · ${t.aiReasonLabel}: ${open.reasoning}` : ""}</dd></div>
              {open.note && <div><dt>{t.studentNoteLabel}</dt><dd>{open.note}</dd></div>}
            </dl>
            <form action={`/api/flags/${open.id}/decision`} method="post" className="form">
              <label className="field">{t.newMark}
                <select name="mark" defaultValue={String(open.mark)}>
                  {[0, 50, 100].map((m) => <option key={m} value={m}>{points(m, open.points)}</option>)}
                </select>
              </label>
              <label className="field">{t.commentToStudent}<textarea name="comment" maxLength={1000} /></label>
              <div className="actions right">
                <button type="submit" name="decision" value="keep" className="btn ghost">{t.keepAiMark}</button>
                <button type="submit" name="decision" value="change" className="btn primary">{t.changeMark}</button>
              </div>
            </form>
          </section>
        </div>
      )}
    </Shell>
  );
}
