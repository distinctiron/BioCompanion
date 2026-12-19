import Link from "next/link";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import { app } from "@/app-context";
import { catalog } from "@/catalog";

/** CatalogEditor: the Teacher's start page. Lists every Subject, Drafts too, and makes new ones. */
export default async function CatalogEditorPage() {
  const me = await requireRole("Teacher");
  const { t } = await labels(me);
  const subjects = await catalog((await app()).db).all();
  return (
    <Shell person={me} active="/teacher/catalog">
      <div className="page-head">
        <h1>{t.catalog}</h1>
      </div>
      <section className="panel">
        <h2>{t.allSubjects}</h2>
        <ul className="rows" aria-label={t.allSubjects}>
          {subjects.map((s) => (
            <li key={s.id} className="row-item cols">
              <Link href={`/teacher/catalog/${s.id}`} className="link">{s.title}</Link>
              <span className="muted">{s.level}</span>
              <span className={`badge ${s.status === "published" ? "ok" : "warn"}`}>{s.status === "published" ? t.published : t.draft}</span>
              <Link href={`/teacher/catalog/${s.id}`} className="btn ghost small" aria-label={`${t.lessons}: ${s.title}`}>{t.lessons} · {t.preview}</Link>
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
