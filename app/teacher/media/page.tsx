import Link from "next/link";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import { kindLabels } from "@/i18n/labels";
import { library } from "@/app-context";
import { UploadForm } from "./UploadForm";

/** MediaUpload: the shared Visualization library, searchable, and the form to add a file to it. */
export default async function MediaUploadPage({ searchParams }: { searchParams: Promise<{ q?: string; problem?: string; uploaded?: string; deleted?: string; delete?: string }> }) {
  const me = await requireRole("Teacher");
  const { t } = await labels(me);
  const { q = "", problem, uploaded, deleted, delete: deleting } = await searchParams;
  const lib = await library();
  const items = await lib.library(q);
  const here = (extra: Record<string, string> = {}) => `/teacher/media?${new URLSearchParams({ ...(q ? { q } : {}), ...extra })}`;
  // DeleteVisualization: the confirmation, opened by a library item's Delete; nothing is deleted until it is confirmed.
  const toDelete = deleting ? await lib.get(deleting) : undefined;
  const usage = toDelete ? await lib.usage(toDelete.id) : [];
  const kind = kindLabels(t);
  const problems: Record<string, string> = {
    title: t.uploadProblemTitle, type: t.uploadProblemType, contents: t.uploadProblemContents, size: t.uploadProblemSize, file: t.uploadProblemFile, failed: t.uploadProblemFailed,
  };
  return (
    <Shell person={me} active="/teacher/media">
      <div className="page-head">
        <h1>{t.uploadAVisualization}</h1>
        <span className="spacer" />
        <Link href="/teacher/catalog" className="btn ghost">{t.backToCatalog}</Link>
      </div>
      {problem && problems[problem] && <div className="alert error" role="alert">{problems[problem]}</div>}
      {uploaded && <div className="alert info" role="status">{t.uploaded}</div>}
      {deleted && <div className="alert info" role="status">{t.vizDeleted}</div>}
      <section className="panel" aria-label={t.vizLibrary}>
        <h2>{t.vizLibrary}</h2>
        <form method="get" className="search-row" role="search">
          <input name="q" defaultValue={q} aria-label={t.searchVisualizations} placeholder={t.searchVisualizations} />
          <button type="submit" className="btn ghost">{t.search}</button>
        </form>
        {items.length === 0 && <p className="muted">{t.noVisualizations}</p>}
        <ul className="rows" aria-label={t.vizLibrary}>
          {items.map((v) => (
            <li key={v.id} id={`viz-${v.id}`} className="row-item">
              <strong>{v.title}</strong>
              <span className="muted">{kind[v.kind]} · {v.usedIn.length ? `${t.usedIn} ${v.usedIn.join(", ")}` : t.notUsed}</span>
              <span className="row-actions">
                <Link href={here({ delete: v.id })} className="btn ghost small" aria-label={`${t.deleteBtn}: ${v.title}`} scroll={false}>{t.deleteBtn}</Link>
              </span>
            </li>
          ))}
        </ul>
      </section>
      {toDelete && (
        <div className="confirm-backdrop">
          <dialog open className="confirm-dialog" aria-labelledby="delete-viz-heading">
            <h2 id="delete-viz-heading">{t.deleteVizHeading.replace("{title}", toDelete.title)}</h2>
            {usage.length ? (
              <>
                <p>{t.vizUsedInLessons}</p>
                <ul className="rows">
                  {usage.map((u) => (
                    <li key={u.lessonId} className="row-item">
                      <strong>{t.lesson} {u.lessonNumber}: {u.lesson}</strong>
                      <span className="muted">{u.subject} · {t.module} {u.moduleNumber}: {u.module}</span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p>{t.vizUsedInNoLesson}</p>
            )}
            <div className="alert warning" role="alert">
              <strong>{t.cannotBeUndone}</strong>
              <p>{t.vizDeleteWarning}</p>
            </div>
            <div className="confirm-actions">
              <Link href={here()} className="btn ghost" scroll={false} autoFocus>{t.cancel}</Link>
              <form method="post" action={`/api/media/${toDelete.id}/delete`}>
                <button type="submit" className="btn danger">{t.deleteVisualization}</button>
              </form>
            </div>
          </dialog>
        </div>
      )}
      <UploadForm
        labels={{ title: t.vizTitle, file: t.visualizationFile, accepted: t.vizAccepted, noSimulations: t.vizNoSimulations, upload: t.uploadBtn, uploading: t.uploading, titlePlaceholder: t.vizTitlePlaceholder }}
      />
    </Shell>
  );
}
