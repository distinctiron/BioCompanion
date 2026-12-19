import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/ui/Shell";
import { studentOrPreview } from "@/ui/access";
import { labels } from "@/i18n/server";
import { VisualizationView } from "@/ui/VisualizationView";
import { textBlocks } from "@/lessons";
import { lessonView } from "@/ui/preview-view";
import { Crumbs, PageHead } from "@/ui/page-frame";

/** Lesson: a Published Lesson read as an article, or the Teacher's Preview of one (a Draft too). A Draft Lesson is "not found" to a Student. A Student opening it counts it as opened. */
export default async function LessonPage({ params, searchParams }: { params: Promise<{ id: string; lessonId: string }>; searchParams: Promise<{ preview?: string }> }) {
  const { me, preview } = await studentOrPreview((await searchParams).preview);
  const { t } = await labels(me);
  const { id, lessonId } = await params;
  const opened = await lessonView(me.id, preview, id, lessonId, t);
  if (!opened) notFound();
  const { lesson, exercises, embedded } = opened;
  return (
    <Shell person={me} active={opened.nav}>
      <Crumbs crumbs={opened.crumbs} label={t.breadcrumb}><span className="muted"> / {lesson.title}</span></Crumbs>
      <PageHead frame={opened} title={lesson.title} />
      <article className="panel lesson-content" aria-label={t.lessonText}>
        {textBlocks(lesson.body).map((b, i) => (
          <div key={i}>
            {b.heading && <h2>{b.heading}</h2>}
            {b.text && <p className="prose">{b.text}</p>}
          </div>
        ))}
      </article>
      {exercises.length > 0 && (
        <section className="panel" aria-label={t.lessonsExercises}>
          <h2>{t.lessonsExercises}</h2>
          <ul className="rows" aria-label={t.lessonsExercises}>
            {exercises.map((e) => (
              <li key={e.id} className="row-item">
                <span>{t.exercise}: {e.title}</span>
                <span className="spacer" />
                {e.status && <span className={`badge ${e.done ? "ok" : "warn"}`}>{e.status}</span>}
                <Link href={e.href} className="btn primary">{t.startExercise}</Link>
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
