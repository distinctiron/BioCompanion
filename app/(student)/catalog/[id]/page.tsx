import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import { app } from "@/app-context";
import { catalog } from "@/catalog";
import { lessons as lessonStore } from "@/lessons";

/** SubjectDetail: a Published Subject with its Modules as collapsible sections (no Module page). A Draft is "not found". */
export default async function SubjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireRole("Student");
  const { t } = await labels(me);
  const { id } = await params;
  const c = catalog((await app()).db);
  const subject = await c.publishedSubject(id);
  if (!subject) notFound();
  const modules = await c.modules(id);
  const ls = lessonStore((await app()).db);
  const published = await ls.publishedOfSubject(id);
  const opened = await ls.openedBy(me.id, id);
  return (
    <Shell person={me} active="/catalog">
      <nav aria-label={t.breadcrumb} className="crumbs">
        <Link href="/catalog" className="link">{t.catalog}</Link> <span className="muted">/ {subject.title}</span>
      </nav>
      <div className="page-head">
        <h1>{subject.title}</h1>
        <span className="spacer" />
        {subject.level && <span className="badge info">{subject.level}</span>}
      </div>
      <h2>{t.modules}</h2>
      {modules.length === 0 && <p className="muted">{t.noModules}</p>}
      <div className="accordion">
        {modules.map((m, i) => (
          <details key={m.id} className="module">
            <summary>
              <strong>{t.module} {i + 1}: {m.name}</strong>
            </summary>
            <p className="muted module-body">{m.summary || t.noModuleSummary}</p>
            <ul className="rows" aria-label={`${t.lessons}: ${m.name}`}>
              {published.filter((l) => l.module_id === m.id).map((l, n) => (
                <li key={l.id} className="row-item">
                  <Link href={`/catalog/${id}/lessons/${l.id}`} className="link">{t.lesson} {n + 1}: {l.title}</Link>
                  <span className="spacer" />
                  <span className={`badge ${opened.has(l.id) ? "ok" : "warn"}`}>{opened.has(l.id) ? t.lessonDone : t.lessonNotStarted}</span>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
    </Shell>
  );
}
