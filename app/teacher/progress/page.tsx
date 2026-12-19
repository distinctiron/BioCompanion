import { Fragment } from "react";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { app } from "@/app-context";
import { labels } from "@/i18n/server";
import { catalog } from "@/catalog";
import { classProgress, PERIODS, STRUGGLING_BELOW, type Figures, type LessonRow, type Period } from "@/class-progress";

const pct = (n: number | null) => (n === null ? "–" : `${n}%`);
const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : "±"}${Math.abs(n)}%`;

/** A small line of overall completion over the last periods; the points that are hidden leave gaps. */
function Sparkline({ points, label }: { points: (number | null)[]; label: string }) {
  const shown = points.map((v, i) => ({ v, i })).filter((p): p is { v: number; i: number } => p.v !== null);
  if (shown.length < 2) return null;
  const x = (i: number) => (i * 100) / (points.length - 1);
  const y = (v: number) => 22 - (v * 20) / 100;
  return (
    <svg className="sparkline" viewBox="0 0 100 24" preserveAspectRatio="none" role="img" aria-label={`${label}: ${points.map(pct).join(", ")}`}>
      <polyline points={shown.map((p) => `${x(p.i)},${y(p.v)}`).join(" ")} fill="none" stroke="currentColor" strokeWidth="2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/** ClassProgress: class-wide averages per Subject, Lesson and Exercise, and where the Class struggles. Never per Student. */
export default async function ClassProgressPage({ searchParams }: { searchParams: Promise<{ subject?: string; period?: string }> }) {
  const me = await requireRole("Teacher");
  const { t } = await labels(me);
  const { db } = await app();
  const all = await catalog(db).published();
  const query = await searchParams;
  const chosen = query.subject;
  const subjectId = all.some((s) => s.id === chosen) ? chosen : undefined;
  const period: Period = PERIODS.find((p) => p === query.period) ?? "all";
  const periodLabel = { week: t.periodThisWeek, month: t.periodThisMonth, all: t.periodAllTime };
  const { totals, scoreChange, completionTrend, subjects, struggling, weakest } = await classProgress(db, { subjectId, period });
  const versus = { week: t.vsLastWeek, month: t.vsLastMonth, all: t.vsMonthAgo }[period];
  const below = (text: string) => text.replace("{n}", String(STRUGGLING_BELOW));
  const cells = (f: Figures | null) =>
    f ? (
      <>
        <td data-label={t.avgScore}>{f.averageScore}%</td>
        <td data-label={t.shareRight}>{f.shareRight}%</td>
        <td data-label={t.avgCompletion}>{f.averageCompletion}%</td>
        <td data-label={t.avgRetries}>{f.averageRetries}</td>
      </>
    ) : (
      <td colSpan={4} className="muted">{t.figuresHidden}</td>
    );
  // A Lesson with no Exercises has no Score, share right or retries: only whether it was opened.
  const lessonCells = (l: LessonRow) =>
    l.exercises.length ? cells(l.figures) : l.completion === null ? (
      <td colSpan={4} className="muted">{t.figuresHidden}</td>
    ) : (
      <>
        <td data-label={t.avgScore} className="muted">{t.notApplicable}</td>
        <td data-label={t.shareRight} className="muted">{t.notApplicable}</td>
        <td data-label={t.avgCompletion}>{l.completion}%</td>
        <td data-label={t.avgRetries} className="muted">{t.notApplicable}</td>
      </>
    );
  return (
    <Shell person={me} active="/teacher/progress">
      <div className="page-head">
        <h1>{t.classProgress}</h1>
        <span className="spacer" />
        <form method="get" className="row end">
          <label className="field">{t.showSubject}
            <select name="subject" defaultValue={subjectId ?? ""}>
              <option value="">{t.allSubjects}</option>
              {all.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
          </label>
          <label className="field">{t.periodLabel}
            <select name="period" defaultValue={period}>
              {PERIODS.map((p) => <option key={p} value={p}>{periodLabel[p]}</option>)}
            </select>
          </label>
          <button className="btn ghost" type="submit">{t.showButton}</button>
        </form>
      </div>
      <p className="muted intro">{t.classProgressIntro}</p>
      <div className="stats four" role="group" aria-label={t.classProgress}>
        <div className="tile"><span className="muted">{t.classAverageScore}</span><strong className="stat">{pct(totals.averageScore)}</strong>{scoreChange !== null && <span className="muted">{signed(scoreChange)} {versus}</span>}</div>
        <div className="tile"><span className="muted">{t.overallCompletion}</span><strong className="stat">{pct(totals.overallCompletion)}</strong><Sparkline points={completionTrend} label={t.completionTrend} /></div>
        <div className="tile"><span className="muted">{t.lessonsCompleted}</span><strong className="stat">{pct(totals.lessonsCompleted)}</strong><span className="muted">{t.classWideShare}</span></div>
        <div className="tile"><span className="muted">{t.exercisesCompleted}</span><strong className="stat">{pct(totals.exercisesCompleted)}</strong><span className="muted">{t.classWideShare}</span></div>
      </div>
      <section className="panel" aria-label={t.howFarAlong}>
        <h2>{t.howFarAlong}</h2>
        {subjects.length === 0 ? <p className="muted">{t.noPublishedSubjects}</p> : subjects.map((s) => (
          <details key={s.id} className="accordion">
            <summary><strong>{s.title}</strong> <span className="muted">{t.lessonsShareWord} {pct(s.lessonsCompleted)} · {t.exercisesShareWord} {pct(s.exercisesCompleted)}</span></summary>
            {s.modules.length === 0 ? <p className="muted">{t.noModulesYet}</p> : s.modules.map((m, i) => (
              <label key={m.id} className="module-progress">
                <span>{t.moduleWord} {i + 1}: {m.name} <span className="muted">{m.completion === null ? t.figuresHidden : `${m.completion}%`}</span></span>
                <progress max={100} value={m.completion ?? 0} />
              </label>
            ))}
          </details>
        ))}
      </section>
      <div className="two-up">
        <section className="panel" aria-label={t.whereClassStruggles}>
          <h2>{t.whereClassStruggles}</h2>
          <p className="muted">{below(struggling.length === 0 ? t.noStruggleYet : t.strugglingHint)}</p>
          {struggling.length > 0 && (
            <div className="table-wrap">
              <table className="table figures">
                <thead><tr><th scope="col">{t.exercise}</th><th scope="col">{t.colSubjectModule}</th><th scope="col">{t.avgScore}</th><th scope="col">{t.avgRetries}</th></tr></thead>
                <tbody>
                  {struggling.map((s) => (
                    <tr key={s.id}>
                      <td data-label={t.exercise}>{s.title} <span className="badge warn">{t.strugglingBadge}</span></td>
                      <td data-label={t.colSubjectModule}>{s.subject} · {s.module}</td>
                      <td data-label={t.avgScore}>{s.averageScore}%</td>
                      <td data-label={t.avgRetries}>{s.averageRetries}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section className="panel" aria-label={t.weakestTopics}>
          <h2>{t.weakestTopics}</h2>
          {weakest.length === 0 ? <p className="muted">{below(t.noWeakestYet)}</p> : (
            <ul className="plain-list">
              {weakest.map((w) => <li key={w.id}><span>{w.title} <span className="muted">{w.subject}</span></span><strong>{w.averageScore}%</strong></li>)}
            </ul>
          )}
        </section>
      </div>
      {subjects.length === 0 && <p className="muted">{t.noPublishedSubjects}</p>}
      {subjects.map((s) => (
        <section key={s.id} className="panel" aria-label={s.title}>
          <h2>{s.title}</h2>
          <div className="table-wrap">
            <table className="table figures">
              <colgroup><col className="item" /><col /><col /><col /><col /></colgroup>
              <thead><tr><th scope="col">{t.colItem}</th><th scope="col">{t.avgScore}</th><th scope="col">{t.shareRight}</th><th scope="col">{t.avgCompletion}</th><th scope="col">{t.avgRetries}</th></tr></thead>
              <tbody>
                <tr><th scope="row">{s.title}</th>{cells(s.figures)}</tr>
                {s.lessons.map((l) => (
                  <Fragment key={l.id}>
                    <tr><th scope="row">{t.lessonWord}: {l.title}{l.exercises.length === 0 && <span className="muted"> · {t.noExercisesInLesson}</span>}</th>{lessonCells(l)}</tr>
                    {l.exercises.map((e) => <tr key={e.id}><td>{e.title}</td>{cells(e.figures)}</tr>)}
                  </Fragment>
                ))}
                {s.moduleExercises.map((e) => <tr key={e.id}><td>{e.title}</td>{cells(e.figures)}</tr>)}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      <div className="alert info full" role="note"><strong>{t.progressPrivacyTitle}</strong> {t.progressPrivacyBody}</div>
    </Shell>
  );
}
