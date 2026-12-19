import Link from "next/link";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import { app } from "@/app-context";
import { catalog, matching } from "@/catalog";

/** CatalogEditor: the Teacher's start page. Lists every Subject, Drafts too, and makes new ones. */
export default async function CatalogEditorPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireRole("Teacher");
  const { t } = await labels(me);
  const searched = (await searchParams).q ?? "";
  const c = catalog((await app()).db);
  const subjects = matching(await c.all(), searched, searched.trim() ? await c.allModules() : []);
  return (
    <Shell person={me} active="/teacher/catalog" searched={searched}>
      <div className="page-head">
        <h1>{t.catalog}</h1>
      </div>
      <section className="panel">
        <h2>{t.allSubjects}</h2>
        {subjects.length === 0 && searched.trim() && <p className="muted">{t.noSubjectsFound}</p>}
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
    </Shell>
  );
}
