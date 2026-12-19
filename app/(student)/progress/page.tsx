import Link from "next/link";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import { app } from "@/app-context";
import { studentProgress } from "@/progress";
import { flags } from "@/flags";
import { formatDateTime } from "@/i18n/format";

/** Progress: the Student's own Scores, and what is Done per Subject, Module and Lesson. */
export default async function ProgressPage({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const me = await requireRole("Student");
  const { t, lang } = await labels(me);
  const subjects = await studentProgress((await app()).db, me.id);
  const myFlags = await flags((await app()).db).forStudent(me.id);
  const exerciseRows = subjects.flatMap((s) => s.modules.flatMap((m) => [...m.exercises, ...m.lessons.flatMap((l) => l.exercises)]));
  const q = await searchParams;
  const period = q.period === "week" || q.period === "month" ? q.period : "all";
  const since = period === "all" ? 0 : Date.now() - (period === "week" ? 7 : 30) * 86_400_000;
  const inPeriod = exerciseRows.filter((e) => !since || (e.at !== null && new Date(e.at).getTime() >= since));
  const done = inPeriod.filter((e) => e.score !== null || e.awaiting); // Awaiting marking counts as Done
  const scored = inPeriod.filter((e) => e.score !== null);
  const recent = subjects
    .flatMap((s) => s.modules.flatMap((m) => [...m.exercises, ...m.lessons.flatMap((l) => l.exercises)]).map((e) => ({ ...e, subject: s.subject })))
    .filter((e) => e.at !== null)
    .sort((a, b) => new Date(b.at!).getTime() - new Date(a.at!).getTime())
    .slice(0, 5);
  const average = scored.length ? Math.round(scored.reduce((n, e) => n + (e.score ?? 0), 0) / scored.length) : null;
  return (
    <Shell person={me} active="/progress">
      <div className="page-head"><h1>{t.yourProgress}</h1></div>
      <form method="get" className="toolbar row start">
        <label className="field">{t.periodLabel}
          <select name="period" defaultValue={period} aria-label={t.periodLabel}>
            <option value="week">{t.periodThisWeek}</option>
            <option value="month">{t.periodThisMonth}</option>
            <option value="all">{t.periodAllTime}</option>
          </select>
        </label>
        <button type="submit" className="btn ghost small">{t.showPeriod}</button>
      </form>
      <div className="grid stats">
        <div className="tile"><span className="muted">{t.exercisesCompleted}</span><strong className="stat" data-testid="completed">{done.length}</strong></div>
        <div className="tile"><span className="muted">{t.averageScore}</span><strong className="stat" data-testid="average">{average === null ? "–" : `${average}%`}</strong></div>
        <div className="tile"><span className="muted">{t.subjectsInProgress}</span><strong className="stat" data-testid="subjects-in-progress">{subjects.filter((s) => !s.done && s.modules.some((m) => m.started)).length}</strong></div>
      </div>
      <h2 id="recent-attempts">{t.recentAttempts}</h2>
      {recent.length === 0 ? <p className="muted">{t.noAttemptsYet}</p> : (
        <div className="table-wrap">
          <table className="table" aria-labelledby="recent-attempts">
            <thead><tr><th scope="col">{t.exercise}</th><th scope="col">{t.colSubject}</th><th scope="col">{t.colScore}</th><th scope="col">{t.colDate}</th></tr></thead>
            <tbody>
              {recent.map((e) => (
                <tr key={e.id}>
                  <td><Link href={`/catalog/${e.subject.id}/exercises/${e.id}`} className="link">{e.title}</Link></td>
                  <td>{e.subject.title}</td>
                  <td>{e.awaiting ? t.awaitingMarking : `${e.score}%`}</td>
                  <td className="muted">{formatDateTime(e.at!, lang)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <section className="panel" aria-label={t.flaggedShortAnswers}>
        <h2>{t.flaggedShortAnswers}</h2>
        {myFlags.length === 0 ? <p className="muted">{t.noFlagsYet}</p> : (
          <ul className="rows">
            {myFlags.map((f) => (
              <li key={f.id} className="row-item">
                <Link href={`/catalog/${f.subjectId}/exercises/${f.exerciseId}`} className="link">{f.title}</Link>
                <span className="spacer" />
                <span className={`badge ${f.status === "changed" ? "ok" : "info"}`}>{f.status === "waiting" ? t.flagWaitingShort : f.status === "kept" ? t.flagKept : t.flagChanged}</span>
                {f.comment && <span className="muted">{t.teacherComment}: {f.comment}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
      <h2>{t.exercisesBySubject}</h2>
      {subjects.length === 0 && <p className="muted">{t.noProgressYet}</p>}
      {subjects.map((s) => (
        <section key={s.subject.id} className="panel" aria-label={s.subject.title}>
          <div className="page-head">
            <h3><Link href={`/catalog/${s.subject.id}`} className="link">{s.subject.title}</Link></h3>
            <span className="spacer" />
            <span className={`badge ${s.done ? "ok" : "warn"}`}>{s.done ? t.done : `${s.percent}%`}</span>
          </div>
          <progress value={s.percent} max={100} aria-label={`${t.subjectCompletion}: ${s.subject.title}`} />
          {s.modules.map((m, i) => (
            <div key={m.id} className="module-progress" aria-label={`${t.module} ${i + 1}: ${m.name}`} role="group">
              <div className="row-item">
                <strong>{t.module} {i + 1}: {m.name}</strong>
                <span className="spacer" />
                <span className={`badge ${m.done ? "ok" : "warn"}`}>{m.done ? t.moduleDone : m.started ? t.moduleInProgress : t.moduleNotStarted}</span>
              </div>
              <ul className="rows" aria-label={`${t.yourScores}: ${m.name}`}>
                {m.lessons.map((l) => (
                  <li key={l.id} className="row-item">
                    <Link href={`/catalog/${s.subject.id}/lessons/${l.id}`} className="link">{t.lesson}: {l.title}</Link>
                    <span className="spacer" />
                    <span className={`badge ${l.done ? "ok" : "warn"}`}>{l.done ? t.done : l.started ? t.inProgress : t.notStarted}</span>
                  </li>
                ))}
                {[...m.exercises, ...m.lessons.flatMap((l) => l.exercises)].map((e) => (
                  <li key={e.id} className="row-item">
                    <Link href={`/catalog/${s.subject.id}/exercises/${e.id}`} className="link">{t.exercise}: {e.title}</Link>
                    <span className="spacer" />
                    {e.aiMarked && <span className="badge info">{t.aiMarked}</span>}
                    <span className={`badge ${e.score === 100 ? "ok" : "warn"}`}>{e.awaiting ? t.awaitingMarking : e.score === null ? t.notAttempted : `${e.score}%`}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      ))}
    </Shell>
  );
}
