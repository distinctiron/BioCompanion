import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import { app, library } from "@/app-context";
import { VisualizationView } from "@/ui/VisualizationView";
import { lessons as lessonStore, textBlocks } from "@/lessons";
import { studentProgress } from "@/progress";

/** Lesson: a Published Lesson read as an article. A Draft Lesson is "not found". Opening it counts it as opened. */
export default async function LessonPage({ params }: { params: Promise<{ id: string; lessonId: string }> }) {
  const me = await requireRole("Student");
  const { t } = await labels(me);
  const { id, lessonId } = await params;
  const opened = await lessonStore((await app()).db).openForStudent(me.id, id, lessonId);
  if (!opened) notFound();
  const { subject, lesson } = opened;
  const progress = (await studentProgress((await app()).db, me.id)).find((p) => p.subject.id === id)?.modules.flatMap((m) => m.lessons).find((l) => l.id === lessonId);
  const lib = await library();
  const embedded = await Promise.all((await lib.forLesson(lesson.id)).map(async (v) => ({ v, url: (await lib.link(v.id)).url })));
  return (
    <Shell person={me} active="/catalog">
      <nav aria-label={t.breadcrumb} className="crumbs">
        <Link href="/catalog" className="link">{t.catalog}</Link> <span className="muted">/ </span>
        <Link href={`/catalog/${id}`} className="link">{subject.title}</Link> <span className="muted">/ {lesson.title}</span>
      </nav>
      <div className="page-head">
        <h1>{lesson.title}</h1>
        <span className="spacer" />
        <span className={`badge ${progress?.done ? "ok" : "warn"}`}>{progress?.done ? t.done : t.inProgress}</span>
      </div>
      <article className="panel lesson-content" aria-label={t.lessonText}>
        {textBlocks(lesson.body).map((b, i) => (
          <div key={i}>
            {b.heading && <h2>{b.heading}</h2>}
            {b.text && <p className="prose">{b.text}</p>}
          </div>
        ))}
      </article>
      {progress && progress.exercises.length > 0 && (
        <section className="panel" aria-label={t.lessonsExercises}>
          <h2>{t.lessonsExercises}</h2>
          <ul className="rows" aria-label={t.lessonsExercises}>
            {progress.exercises.map((e) => (
              <li key={e.id} className="row-item">
                <span>{t.exercise}: {e.title}</span>
                <span className="spacer" />
                <span className={`badge ${e.done ? "ok" : "warn"}`}>{e.done ? `${t.done} · ${e.score}%` : t.notStarted}</span>
                <Link href={`/catalog/${id}/exercises/${e.id}`} className="btn primary">{t.startExercise}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {embedded.map(({ v, url }) => (
        <section key={v.id} className="panel embedded lesson-content" aria-label={`${t.mediaAlt}: ${v.title}`}>
          <h2>{v.title}</h2>
          <VisualizationView viz={v} url={url} t={t} />
          <Link href={`/catalog/${id}/visualizations/${v.id}`} className="btn ghost">{t.openFull}</Link>
        </section>
      ))}
    </Shell>
  );
}
