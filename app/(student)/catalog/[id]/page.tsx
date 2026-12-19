import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import { app } from "@/app-context";
import { catalog } from "@/catalog";

/** SubjectDetail: a Published Subject with its Modules as collapsible sections (no Module page). A Draft is "not found". */
export default async function SubjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireRole("Student");
  const { t } = await labels(me);
  const { id } = await params;
  const c = catalog((await app()).db);
  const subject = await c.publishedSubject(id);
  if (!subject) notFound();
  const modules = await c.modules(id);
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
              <strong>{t.modules.replace(/s$/, "")} {i + 1}: {m.name}</strong>
              <span className="muted">{m.summary}</span>
            </summary>
            <p className="muted module-body">{m.summary}</p>
          </details>
        ))}
      </div>
    </Shell>
  );
}
