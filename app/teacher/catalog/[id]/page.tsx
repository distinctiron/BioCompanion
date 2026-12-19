import { notFound } from "next/navigation";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import { app } from "@/app-context";
import { catalog } from "@/catalog";

/** CatalogEditor for one Subject: its title and Level, its Modules in order, and Publish. */
export default async function EditSubjectPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireRole("Teacher");
  const { t } = await labels(me);
  const { id } = await params;
  const c = catalog((await app()).db);
  const subject = await c.subject(id);
  if (!subject) notFound();
  const modules = await c.modules(id);
  const history = (await c.auditLog()).filter((e) => e.action === "publish" && e.item === subject.title);
  const published = subject.status === "published";
  return (
    <Shell person={me} active="/teacher/catalog">
      <div className="page-head">
        <h1>{t.editSubject}: {subject.title}</h1>
        <span className="spacer" />
        <span className={`badge ${published ? "ok" : "warn"}`}>{published ? t.published : t.draft}</span>
        <form action={`/api/catalog/subjects/${id}/publish`} method="post">
          <button type="submit" className="btn primary">{t.publish}</button>
        </form>
      </div>
      {!published && <p className="muted">{t.subjectNotPublished}</p>}
      <form className="form panel" action={`/api/catalog/subjects/${id}`} method="post">
        <div className="two">
          <label className="field">{t.subjectTitle}<input name="title" defaultValue={subject.title} required /></label>
          <label className="field">{t.level}<input name="level" defaultValue={subject.level} placeholder={t.levelPlaceholder} /></label>
        </div>
        <div><button type="submit" className="btn ghost">{t.saveDraft}</button></div>
      </form>
      <section className="panel">
        <h2>{t.modules}</h2>
        {modules.length === 0 && <p className="muted">{t.noModules}</p>}
        <ol className="rows" aria-label={t.modules}>
          {modules.map((m, i) => (
            <li key={m.id} className="row-item">
              <strong>{i + 1}. {m.name}</strong>
              <span className="muted">{m.summary}</span>
              <span className="spacer" />
              <form action={`/api/catalog/modules/${m.id}`} method="post" className="inline">
                <input type="hidden" name="subject" value={id} />
                <button name="move" value="up" className="btn ghost small" disabled={i === 0} aria-label={`${t.move} ${m.name} ${t.moveUp}`}>↑</button>
                <button name="move" value="down" className="btn ghost small" disabled={i === modules.length - 1} aria-label={`${t.move} ${m.name} ${t.moveDown}`}>↓</button>
              </form>
            </li>
          ))}
        </ol>
        <form className="form" action={`/api/catalog/subjects/${id}/modules`} method="post">
          <label className="field">{t.moduleName}<input name="name" required /></label>
          <label className="field">{t.moduleSummary}<input name="summary" /></label>
          <div><button type="submit" className="btn ghost">{t.addModule}</button></div>
        </form>
      </section>
      <section className="panel">
        <h2>{t.publishHistory}</h2>
        {history.length === 0 && <p className="muted">{t.nothingPublished}</p>}
        <ul className="rows" aria-label={t.publishHistory}>
          {history.map((e, i) => (
            <li key={i} className="row-item"><span>{e.item}</span><span className="muted">{new Date(e.at).toISOString().replace("T", " ").slice(0, 16)} UTC</span></li>
          ))}
        </ul>
      </section>
    </Shell>
  );
}
