import Link from "next/link";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import { kindLabels } from "@/i18n/labels";
import { library } from "@/app-context";
import { UploadForm } from "./UploadForm";

/** MediaUpload: the shared Visualization library, searchable, and the form to add a file to it. */
export default async function MediaUploadPage({ searchParams }: { searchParams: Promise<{ q?: string; problem?: string; uploaded?: string }> }) {
  const me = await requireRole("Teacher");
  const { t } = await labels(me);
  const { q = "", problem, uploaded } = await searchParams;
  const items = await (await library()).library(q);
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
      <UploadForm
        labels={{ title: t.vizTitle, file: t.visualizationFile, accepted: t.vizAccepted, noSimulations: t.vizNoSimulations, upload: t.uploadBtn, uploading: t.uploading, titlePlaceholder: t.vizTitlePlaceholder }}
      />
    </Shell>
  );
}
