import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import { app } from "@/app-context";
import { catalog } from "@/catalog";
import { lessons as lessonStore, textBlocks } from "@/lessons";

/** Lesson: a Published Lesson read as an article. A Draft Lesson is "not found". Opening it counts it as opened. */
export default async function LessonPage({ params }: { params: Promise<{ id: string; lessonId: string }> }) {
  const me = await requireRole("Student");
  const { t } = await labels(me);
  const { id, lessonId } = await params;
  const db = (await app()).db;
  const ls = lessonStore(db);
  const lesson = await ls.publishedLesson(lessonId);
  if (!lesson || lesson.subject_id !== id) notFound();
  const subject = await catalog(db).publishedSubject(id);
  if (!subject) notFound();
  await ls.markOpened(me.id, lesson.id);
  const siblings = await ls.publishedOfSubject(id);
  const at = siblings.findIndex((l) => l.id === lesson.id);
  const prev = siblings[at - 1];
  const next = siblings[at + 1];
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
      <div className="page-head">
        {prev ? <Link href={`/catalog/${id}/lessons/${prev.id}`} className="btn ghost">← {prev.title}</Link> : <span />}
        <span className="spacer" />
        {next && <Link href={`/catalog/${id}/lessons/${next.id}`} className="btn primary">{next.title} →</Link>}
      </div>
    </Shell>
  );
}
