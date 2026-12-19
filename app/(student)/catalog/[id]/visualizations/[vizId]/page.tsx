import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { VisualizationView } from "@/ui/VisualizationView";
import { labels } from "@/i18n/server";
import { app, library } from "@/app-context";
import { catalog } from "@/catalog";

export const dynamic = "force-dynamic";

/** Visualization: one file from a Published Lesson, to turn and zoom (3D), view (image) or play (video). Anything else is "not found". */
export default async function VisualizationPage({ params }: { params: Promise<{ id: string; vizId: string }> }) {
  const me = await requireRole("Student");
  const { t } = await labels(me);
  const { id, vizId } = await params;
  const lib = await library();
  const viz = await lib.forStudent(vizId);
  if (!viz || viz.subject_id !== id) notFound();
  const subject = await catalog((await app()).db).publishedSubject(id);
  if (!subject) notFound();
  const { url } = await lib.link(viz.id);
  return (
    <Shell person={me} active="/catalog">
      <nav aria-label={t.breadcrumb} className="crumbs">
        <Link href="/catalog" className="link">{t.catalog}</Link> <span className="muted">/ </span>
        <Link href={`/catalog/${id}`} className="link">{subject.title}</Link> <span className="muted">/ {viz.title}</span>
      </nav>
      <div className="page-head"><h1>{viz.title}</h1></div>
      <VisualizationView viz={viz} url={url} t={t} />
      <div className="actions"><Link href={`/catalog/${id}`} className="btn ghost">{t.backToSubject}</Link></div>
    </Shell>
  );
}
