import Link from "next/link";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import { library } from "@/app-context";

/** MediaUpload: the shared Visualization library, searchable, and the form to add a file to it. */
export default async function MediaUploadPage({ searchParams }: { searchParams: Promise<{ q?: string; problem?: string; uploaded?: string }> }) {
  const me = await requireRole("Teacher");
  const { t } = await labels(me);
  const { q = "", problem, uploaded } = await searchParams;
  const items = await (await library()).library(q);
  const kind = { model: t.kindModel, image: t.kindImage, video: t.kindVideo };
  const problems: Record<string, string> = {
    title: t.uploadProblemTitle, type: t.uploadProblemType, contents: t.uploadProblemContents, size: t.uploadProblemSize, file: t.uploadProblemFile,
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
            </li>
          ))}
        </ul>
      </section>
      <form className="form panel" action="/api/media" method="post" encType="multipart/form-data" aria-label={t.visualizationFile}>
        <h2>{t.visualizationFile}</h2>
        <label className="field">{t.vizTitle}<input name="title" required placeholder="e.g. Animal cell cross-section" /></label>
        <label className="field">{t.visualizationFile}<input name="file" type="file" accept=".glb,.png,.jpg,.jpeg,.mp4" required /></label>
        <p className="muted">{t.vizAccepted}</p>
        <p className="muted">{t.vizNoSimulations}</p>
        <div><button type="submit" className="btn primary">{t.uploadBtn}</button></div>
      </form>
    </Shell>
  );
}
