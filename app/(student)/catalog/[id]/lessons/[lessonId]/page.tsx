import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/ui/Shell";
import { studentOrPreview } from "@/ui/access";
import { labels } from "@/i18n/server";
import { library } from "@/app-context";
import { VisualizationView } from "@/ui/VisualizationView";
import { textBlocks } from "@/lessons";
import { lessonView } from "@/ui/preview-view";
import { Crumbs, PreviewBanner, StatusBadge, activeNav, previewHref } from "@/ui/preview";

/** Lesson: a Published Lesson read as an article. A Draft Lesson is "not found". Opening it counts it as opened. */
export default async function LessonPage({ params, searchParams }: { params: Promise<{ id: string; lessonId: string }>; searchParams: Promise<{ preview?: string }> }) {
  const { me, preview } = await studentOrPreview((await searchParams).preview);
  const { t } = await labels(me);
  const { id, lessonId } = await params;
  const opened = await lessonView(me.id, preview, id, lessonId);
  if (!opened) notFound();
  const { subject, lesson, progress, previewExercises } = opened;
  const lib = await library();
  const embedded = await Promise.all((await lib.forLesson(lesson.id)).map(async (v) => ({ v, url: (await lib.link(v.id)).url })));
  return (
    <Shell person={me} active={activeNav(preview)}>
      <Crumbs preview={preview} subject={{ id, title: subject.title }} t={t} trail={<span className="muted"> / {lesson.title}</span>} />
      <PreviewBanner preview={preview} t={t} />
      <div className="page-head">
        <h1>{lesson.title}</h1>
        <span className="spacer" />
        <StatusBadge preview={preview} done={!!progress?.done} pending={t.inProgress} t={t} />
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
      {preview && previewExercises.length > 0 && (
        <section className="panel" aria-label={t.lessonsExercises}>
          <h2>{t.lessonsExercises}</h2>
          <ul className="rows" aria-label={t.lessonsExercises}>
            {previewExercises.map((e) => (
              <li key={e.id} className="row-item">
                <span>{t.exercise}: {e.title}</span>
                <span className="spacer" />
                <Link href={previewHref(`/catalog/${id}/exercises/${e.id}`, true)} className="btn primary">{t.startExercise}</Link>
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
