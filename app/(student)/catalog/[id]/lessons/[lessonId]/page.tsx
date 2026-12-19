import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import { app, library } from "@/app-context";
import { VisualizationView } from "@/ui/VisualizationView";
import { lessons as lessonStore, textBlocks } from "@/lessons";

/** Lesson: a Published Lesson read as an article. A Draft Lesson is "not found". Opening it counts it as opened. */
export default async function LessonPage({ params }: { params: Promise<{ id: string; lessonId: string }> }) {
  const me = await requireRole("Student");
  const { t } = await labels(me);
  const { id, lessonId } = await params;
  const opened = await lessonStore((await app()).db).openForStudent(me.id, id, lessonId);
  if (!opened) notFound();
  const { subject, lesson } = opened;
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
        <span className="badge ok">{t.lessonDone}</span>
      </div>
      <article className="panel lesson-content" aria-label={t.lessonText}>
        {textBlocks(lesson.body).map((b, i) => (
          <div key={i}>
            {b.heading && <h2>{b.heading}</h2>}
            {b.text && <p className="prose">{b.text}</p>}
          </div>
        ))}
      </article>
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
