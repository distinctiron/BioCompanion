import { Fragment } from "react";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { app } from "@/app-context";
import { labels } from "@/i18n/server";
import { classProgress, type Figures } from "@/class-progress";

/** ClassProgress: class-wide averages per Subject, Lesson and Exercise, and where the Class struggles. Never per Student. */
export default async function ClassProgressPage() {
  const me = await requireRole("Teacher");
  const { t } = await labels(me);
  const { subjects, struggling } = await classProgress((await app()).db);
  const cells = (f: Figures | null) =>
    f ? (
      <>
        <td>{f.averageScore}%</td><td>{f.shareRight}%</td><td>{f.averageCompletion}%</td><td>{f.averageRetries}</td>
      </>
    ) : (
      <td colSpan={4} className="muted">{t.figuresHidden}</td>
    );
  return (
    <Shell person={me} active="/teacher/progress">
      <div className="page-head"><h1>{t.classProgress}</h1></div>
      <p className="muted">{t.classProgressIntro}</p>
      <section className="panel" aria-label={t.whereClassStruggles}>
        <h2>{t.whereClassStruggles}</h2>
        {struggling.length === 0 ? <p className="muted">{t.noStruggleYet}</p> : (
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th scope="col">{t.exercise}</th><th scope="col">{t.colSubject}</th><th scope="col">{t.avgScore}</th><th scope="col">{t.avgRetries}</th></tr></thead>
              <tbody>
                {struggling.map((s) => (
                  <tr key={s.id}><td>{s.title} <span className="badge warn">{t.strugglingBadge}</span></td><td>{s.subject}</td><td>{s.averageScore}%</td><td>{s.averageRetries}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      {subjects.length === 0 && <p className="muted">{t.noPublishedSubjects}</p>}
      {subjects.map((s) => (
        <section key={s.id} className="panel" aria-label={s.title}>
          <h2>{s.title}</h2>
          <div className="table-wrap">
            <table className="table">
              <thead><tr><th scope="col">{t.colItem}</th><th scope="col">{t.avgScore}</th><th scope="col">{t.shareRight}</th><th scope="col">{t.avgCompletion}</th><th scope="col">{t.avgRetries}</th></tr></thead>
              <tbody>
                <tr><th scope="row">{s.title}</th>{cells(s.figures)}</tr>
                {s.lessons.map((l) => (
                  <Fragment key={l.id}>
                    <tr><th scope="row">{t.lessonWord}: {l.title}</th>{cells(l.figures)}</tr>
                    {l.exercises.map((e) => <tr key={e.id}><td>{e.title}</td>{cells(e.figures)}</tr>)}
                  </Fragment>
                ))}
                {s.moduleExercises.map((e) => <tr key={e.id}><td>{e.title}</td>{cells(e.figures)}</tr>)}
              </tbody>
            </table>
          </div>
        </section>
      ))}
      <div className="alert info" role="note"><strong>{t.progressPrivacyTitle}</strong> {t.progressPrivacyBody}</div>
    </Shell>
  );
}
