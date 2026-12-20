import Link from "next/link";
import { PreviewLink } from "@/ui/preview";
import { notFound } from "next/navigation";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import type { Labels } from "@/i18n/labels";
import { app, library } from "@/app-context";
import { catalog } from "@/catalog";
import { lessons as lessonStore } from "@/lessons";
import { formatDateTime } from "@/i18n/format";
import { exercises as exerciseStore, TYPE_LABEL_KEY, type Exercise } from "@/exercises";

/** A list of Exercises with the link that adds another. */
function ExerciseList({ t, subjectId, list, label, addHref, edit }: { t: Labels; subjectId: string; list: Exercise[]; label: string; addHref: string; edit?: boolean }) {
  return (
    <div className="ex-group" aria-label={label} role="group">
      {list.length === 0 && <p className="muted">{t.noExercises}</p>}
      {list.length > 0 && (
        <ul className="rows" aria-label={label}>
          {list.map((e) => (
            <li key={e.id} className="row-item ex-row">
              <Link className="link ex-title" href={`/teacher/catalog/${subjectId}/exercises/${e.id}`}>{e.title}</Link>
              <span className="muted ex-type">{t[TYPE_LABEL_KEY[e.type]]}</span>
              <span className={`badge ex-status ${e.status === "published" ? "ok" : "warn"}`}>{e.status === "published" ? t.published : t.draft}</span>
              {edit && <Link className="btn ghost small" href={`/teacher/catalog/${subjectId}/exercises/${e.id}`} aria-label={`${t.edit}: ${e.title}`}>{t.edit}</Link>}
              <span className="ex-preview"><PreviewLink path={`/catalog/${subjectId}/exercises/${e.id}`} label={`${t.previewExercise}: ${e.title}`} t={t} small /></span>
            </li>
          ))}
        </ul>
      )}
      <Link className="btn ghost" href={addHref}>{t.addExercise}</Link>
    </div>
  );
}

/** CatalogEditor for one Subject: its title and Level, its Modules in order, and Publish. */
export default async function EditSubjectPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireRole("Teacher");
  const { t, lang } = await labels(me);
  const { id } = await params;
  const c = catalog((await app()).db);
  const subject = await c.subject(id);
  if (!subject) notFound();
  const modules = await c.modules(id);
  const lessonsOf = await lessonStore((await app()).db).byModule(id);
  const lib = await library();
  const everything = await lib.library();
  const placed = await lib.placedForSubject(id);
  const history = await c.publishHistory(id);
  const x = exerciseStore((await app()).db);
  const exercisesOf = await x.byModule(id);
  const exerciseHistory = await x.history(id);
  const historyLabel: Record<string, string> = { "exercise-publish": t.historyPublish, "exercise-unpublish": t.historyUnpublish, "exercise-delete": t.historyDelete };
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
            <li key={m.id} className="row-item with-actions">
              <span className="row-text"><strong>{i + 1}. {m.name}</strong> <span className="muted">{m.summary}</span></span>
              <form action={`/api/catalog/modules/${m.id}`} method="post" className="inline row-actions">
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
      {modules.map((m, i) => ({ m, i, ls: lessonsOf.get(m.id) ?? [] })).map(({ m, i, ls }) => (
        <section key={m.id} className="panel" aria-label={`${t.module} ${i + 1}: ${m.name}`}>
          <h2>{t.module} {i + 1}: {m.name}</h2>
          <h3>{t.exercises}</h3>
          <ExerciseList t={t} subjectId={id} list={(exercisesOf.get(m.id) ?? []).filter((e) => !e.lesson_id)} label={`${t.exercises}: ${m.name}`} addHref={`/teacher/catalog/${id}/exercises/new?module=${m.id}`} />
          <h3>{t.lessons}</h3>
          {ls.length === 0 && <p className="muted">{t.noLessons}</p>}
          {ls.map((l) => (
            <div key={l.id} className="lesson-block">
              <form id={`lesson-${l.id}`} className="form lesson-form" action={`/api/catalog/lessons/${l.id}`} method="post" aria-label={`${t.lesson}: ${l.title}`}>
                <input type="hidden" name="subject" value={id} />
                <div className="page-head">
                  <h3>{l.title}</h3>
                  <span className="spacer" />
                  {l.drafted_by_assistant && <span className="badge info">{t.draftByAssistant}</span>}
                  <span className={`badge ${l.status === "published" ? "ok" : "warn"}`}>{l.status === "published" ? t.published : t.draft}</span>
                  {l.drafted_by_assistant && l.drafted_from_count != null && <span className="muted">{t.draftFrom.replace("{n}", String(l.drafted_from_count)).replace("{theme}", l.drafted_from_theme ?? "")}</span>}
                </div>
                <label className="field">{t.lessonTitle}<input name="title" defaultValue={l.title} required /></label>
                <label className="field">{t.lessonText}<textarea name="body" defaultValue={l.body} rows={8} /></label>
                <p className="muted">{t.lessonTextHint}</p>
                {l.status === "published" && <p className="muted">{t.lessonDraftNote}</p>}
                <div className="actions">
                  <button type="submit" name="action" value="save" className="btn ghost">{t.saveDraft}</button>
                  <button type="submit" name="action" value="publish" className="btn primary">{t.publishLesson}</button>
                  <PreviewLink path={`/catalog/${id}/lessons/${l.id}`} label={`${t.previewLesson}: ${l.title}`} t={t} />
                  {l.status === "draft" && <button type="submit" name="action" value="discard" formNoValidate className="btn danger">{t.discardLesson}</button>}
                </div>
                {l.status === "draft" && modules.length > 1 && (
                  <div className="row">
                    <label className="field grow">{t.moveToModule}
                      <select name="module" defaultValue={m.id}>
                        {modules.map((o, n) => <option key={o.id} value={o.id}>{n + 1}. {o.name}</option>)}
                      </select>
                    </label>
                    <button type="submit" name="action" value="move" formNoValidate className="btn ghost">{t.moveLesson}</button>
                  </div>
                )}
              </form>
              <div className="lesson-visualizations" role="group" aria-label={`${t.visualizations}: ${l.title}`}>
                <h4>{t.visualizations}</h4>
                {(placed.get(l.id) ?? []).length === 0 && <p className="muted">{t.noPlacedVisualizations}</p>}
                <ul className="rows" aria-label={`${t.visualizations}: ${l.title}`}>
                  {(placed.get(l.id) ?? []).map((v, n, all) => (
                    <li key={v.id} className="row-item">
                      <strong>{v.title}</strong>
                      <span className="spacer" />
                      <form action={`/api/catalog/lessons/${l.id}/visualizations`} method="post" className="inline">
                        <input type="hidden" name="subject" value={id} />
                        <input type="hidden" name="visualization" value={v.id} />
                        <button name="action" value="up" className="btn ghost small" disabled={n === 0} aria-label={`${t.move} ${v.title} ${t.moveUp}`}>↑</button>
                        <button name="action" value="down" className="btn ghost small" disabled={n === all.length - 1} aria-label={`${t.move} ${v.title} ${t.moveDown}`}>↓</button>
                        <button name="action" value="remove" className="btn ghost small" aria-label={`${t.remove} ${v.title}`}>{t.remove}</button>
                      </form>
                    </li>
                  ))}
                </ul>
                <form action={`/api/catalog/lessons/${l.id}/visualizations`} method="post" className="row embed-row" aria-label={`${t.embedVisualization}: ${l.title}`}>
                  <input type="hidden" name="subject" value={id} />
                  <input type="hidden" name="action" value="embed" />
                  <label className="field grow">{t.chooseVisualization}
                    <select name="visualization" required defaultValue="">
                      <option value="" disabled>—</option>
                      {everything.map((v) => <option key={v.id} value={v.id}>{v.title}</option>)}
                    </select>
                  </label>
                  <button type="submit" className="btn ghost">{t.embedVisualization}</button>
                  <Link href="/teacher/media" className="link">{t.uploadVisualization}</Link>
                </form>
              </div>
              {l.drafted_by_assistant && <h4>{t.suggestedExercises}</h4>}
              <ExerciseList edit={l.drafted_by_assistant} t={t} subjectId={id} list={(exercisesOf.get(m.id) ?? []).filter((e) => e.lesson_id === l.id)} label={l.drafted_by_assistant ? `${t.suggestedExercises}: ${l.title}` : `${t.exercises}: ${l.title}`} addHref={`/teacher/catalog/${id}/exercises/new?lesson=${l.id}`} />
            </div>
          ))}
          <form className="form add-lesson" action={`/api/catalog/modules/${m.id}/lessons`} method="post" aria-label={`${t.addLesson}: ${m.name}`}>
            <input type="hidden" name="subject" value={id} />
            <label className="field">{t.lessonTitle}<input name="title" required /></label>
            <div><button type="submit" className="btn ghost">{t.addLesson}</button></div>
          </form>
        </section>
      ))}
      <section className="panel">
        <h2>{t.exerciseHistory}</h2>
        {exerciseHistory.length === 0 && <p className="muted">{t.nothingPublished}</p>}
        <ul className="rows" aria-label={t.exerciseHistory}>
          {exerciseHistory.map((e, i) => (
            <li key={i} className="row-item"><span>{historyLabel[e.action] ?? e.action}: {e.item}</span><span className="muted">{formatDateTime(e.at, lang)}</span></li>
          ))}
        </ul>
      </section>
      <section className="panel">
        <h2>{t.publishHistory}</h2>
        {history.length === 0 && <p className="muted">{t.nothingPublished}</p>}
        <ul className="rows" aria-label={t.publishHistory}>
          {history.map((e, i) => (
            <li key={i} className="row-item"><span>{e.item}</span><span className="muted">{formatDateTime(e.at, lang)}</span></li>
          ))}
        </ul>
      </section>
    </Shell>
  );
}
