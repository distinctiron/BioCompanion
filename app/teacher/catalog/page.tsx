import Link from "next/link";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import { app } from "@/app-context";
import { catalog } from "@/catalog";
import { auditText } from "@/ui/audit";
import { formatDateTime } from "@/i18n/format";

/** CatalogEditor: the Teacher's start page. Lists every Subject, Drafts too, makes new ones, and shows the audit log. */
export default async function CatalogEditorPage({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  const me = await requireRole("Teacher");
  const { t, lang } = await labels(me);
  const { deleted } = await searchParams;
  const c = catalog((await app()).db);
  const [subjects, audit] = await Promise.all([c.all(), c.latestAudit()]);
  return (
    <Shell person={me} active="/teacher/catalog">
      <div className="page-head">
        <h1>{t.catalog}</h1>
      </div>
      {deleted === "subject" && <div className="alert info" role="status">{t.subjectDeleted}</div>}
      <section className="panel">
        <h2>{t.allSubjects}</h2>
        <ul className="rows" aria-label={t.allSubjects}>
          {subjects.map((s) => (
            <li key={s.id} className="row-item cols">
              <Link href={`/teacher/catalog/${s.id}`} className="link">{s.title}</Link>
              <span className="muted">{s.level}</span>
              <span className={`badge ${s.status === "published" ? "ok" : "warn"}`}>{s.status === "published" ? t.published : t.draft}</span>
            </li>
          ))}
        </ul>
      </section>
      <section className="panel">
        <h2>{t.newSubject}</h2>
        <form className="form" action="/api/catalog/subjects" method="post">
          <label className="field">{t.subjectTitle}<input name="title" required /></label>
          <label className="field">{t.level}<input name="level" placeholder={t.levelPlaceholder} /></label>
          <div><button type="submit" className="btn primary">{t.createSubject}</button></div>
        </form>
      </section>
      <section className="panel">
        <h2>{t.auditLog}</h2>
        {audit.length === 0 && <p className="muted">{t.auditEmpty}</p>}
        <ul className="rows" aria-label={t.auditLog}>
          {audit.map((e, i) => (
            <li key={i} className="row-item"><span>{auditText(e, t)}</span><span className="spacer" /><span className="muted">{formatDateTime(e.at, lang)}</span></li>
          ))}
        </ul>
      </section>
    </Shell>
  );
}
