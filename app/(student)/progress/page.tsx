import Link from "next/link";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import { app } from "@/app-context";
import { studentProgress } from "@/progress";

/** Progress: the Student's own Scores, and what is Done per Subject, Module and Lesson. */
export default async function ProgressPage() {
  const me = await requireRole("Student");
  const { t } = await labels(me);
  const subjects = await studentProgress((await app()).db, me.id);
  const exerciseRows = subjects.flatMap((s) => s.modules.flatMap((m) => [...m.exercises, ...m.lessons.flatMap((l) => l.exercises)]));
  const scored = exerciseRows.filter((e) => e.score !== null);
  const average = scored.length ? Math.round(scored.reduce((n, e) => n + (e.score ?? 0), 0) / scored.length) : null;
  return (
    <Shell person={me} active="/progress">
      <div className="page-head"><h1>{t.yourProgress}</h1></div>
      <div className="grid stats">
        <div className="tile"><span className="muted">{t.exercisesCompleted}</span><strong className="stat" data-testid="completed">{scored.length}</strong></div>
        <div className="tile"><span className="muted">{t.averageScore}</span><strong className="stat" data-testid="average">{average === null ? "–" : `${average}%`}</strong></div>
        <div className="tile"><span className="muted">{t.subjectsDone}</span><strong className="stat" data-testid="subjects-done">{subjects.filter((s) => s.done).length}</strong></div>
      </div>
      <h2>{t.exercisesBySubject}</h2>
      {subjects.length === 0 && <p className="muted">{t.noProgressYet}</p>}
      {subjects.map((s) => (
        <section key={s.subject.id} className="panel" aria-label={s.subject.title}>
          <div className="page-head">
            <h3><Link href={`/catalog/${s.subject.id}`} className="link">{s.subject.title}</Link></h3>
            <span className="spacer" />
            <span className={`badge ${s.done ? "ok" : "warn"}`}>{s.done ? t.moduleDone : `${s.percent}%`}</span>
          </div>
          <progress value={s.percent} max={100} aria-label={`${t.subjectCompletion}: ${s.subject.title}`} />
          {s.modules.map((m, i) => (
            <div key={m.id} aria-label={`${t.module} ${i + 1}: ${m.name}`} role="group">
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
                    <span className={`badge ${l.done ? "ok" : "warn"}`}>{l.done ? t.lessonDone : t.lessonNotStarted}</span>
                  </li>
                ))}
                {[...m.exercises, ...m.lessons.flatMap((l) => l.exercises)].map((e) => (
                  <li key={e.id} className="row-item">
                    <Link href={`/catalog/${s.subject.id}/exercises/${e.id}`} className="link">{t.exercise}: {e.title}</Link>
                    <span className="spacer" />
                    <span className={`badge ${e.score === 100 ? "ok" : "warn"}`}>{e.score === null ? t.notAttempted : `${e.score}%`}</span>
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
