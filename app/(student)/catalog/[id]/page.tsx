import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import { kindLabels } from "@/i18n/labels";
import { app, library } from "@/app-context";
import { studentProgress } from "@/progress";
import { TYPE_LABEL_KEY } from "@/exercises";

/** SubjectDetail: a Published Subject with its Modules as collapsible sections (no Module page). A Draft is "not found". */
export default async function SubjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireRole("Student");
  const { t } = await labels(me);
  const { id } = await params;
  const view = (await studentProgress((await app()).db, me.id)).find((p) => p.subject.id === id);
  if (!view) notFound();
  const { subject, modules } = view;
  const visualizations = await (await library()).forSubject(id);
  const kind = kindLabels(t);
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
      <p className="muted">{t.subjectCompletion}: {view.percent}%</p>
      <progress value={view.percent} max={100} aria-label={t.subjectCompletion} />
      <p><Link href="/progress" className="btn ghost">{t.seeProgress}</Link></p>
      <h2>{t.modules}</h2>
      {modules.length === 0 && <p className="muted">{t.noModules}</p>}
      <div className="accordion">
        {modules.map((m, i) => (
          <details key={m.id} className="module">
            <summary>
              <strong>{t.module} {i + 1}: {m.name}</strong>
              <span className="spacer" />
              <span className={`badge ${m.done ? "ok" : "warn"}`}>{m.done ? t.moduleDone : m.started ? t.moduleInProgress : t.moduleNotStarted}</span>
            </summary>
            <p className="muted module-body">{m.summary || t.noModuleSummary}</p>
            <ul className="rows" aria-label={`${t.lessons}: ${m.name}`}>
              {m.lessons.map((l, n) => (
                <li key={l.id} className="row-item">
                  <Link href={`/catalog/${id}/lessons/${l.id}`} className="link">{t.lesson} {n + 1}: {l.title}</Link>
                  <span className="spacer" />
                  <span className={`badge ${l.done ? "ok" : "warn"}`}>{l.done ? t.done : l.started ? t.inProgress : t.notStarted}</span>
                </li>
              ))}
              {m.exercises.map((e) => (
                <li key={e.id} className="row-item cols">
                  <Link href={`/catalog/${id}/exercises/${e.id}`} className="link">{e.title}</Link>
                  <span className="muted">{t[TYPE_LABEL_KEY[e.type]]}</span>
                  <span className={`badge ${e.done ? "ok" : "warn"}`}>{e.done ? `${t.done} · ${e.score}%` : t.exerciseStart}</span>
                </li>
              ))}
            </ul>
          </details>
        ))}
      </div>
      <h2>{t.visualizations}</h2>
      {visualizations.length === 0 && <p className="muted">{t.noVisualizationsInSubject}</p>}
      <div className="grid">
        {visualizations.map((v) => (
          <div key={v.id} className="card tile">
            <strong>{v.title}</strong>
            <span className="badge info">{kind[v.kind]}</span>
            <Link href={`/catalog/${id}/visualizations/${v.id}`} className="btn primary" aria-label={`${t.viewVisualization}: ${v.title}`}>{t.viewVisualization}</Link>
          </div>
        ))}
      </div>
    </Shell>
  );
}
