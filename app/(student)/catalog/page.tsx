import Link from "next/link";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import { app } from "@/app-context";
import { catalog } from "@/catalog";
import { LevelFilter } from "./LevelFilter";

/** Catalog: every Published Subject with its Level; the level filter only narrows the list. */
export default async function CatalogPage({ searchParams }: { searchParams: Promise<{ level?: string; q?: string }> }) {
  const me = await requireRole("Student");
  const { t } = await labels(me);
  const { level = "", q = "" } = await searchParams;
  const c = catalog((await app()).db);
  const [all, levels] = await Promise.all([c.published(), c.levels()]);
  const byLevel = level ? all.filter((s) => s.level === level) : all;
  const subjects = q.trim() ? byLevel.filter((s) => s.title.toLowerCase().includes(q.trim().toLowerCase())) : byLevel;
  return (
    <Shell person={me} active="/catalog">
      <div className="page-head">
        <h1>{t.subjects}</h1>
        <span className="spacer" />
        <LevelFilter levels={levels} current={level} label={t.level} all={t.allLevels} />
      </div>
      {subjects.length === 0 && <p className="muted">{t.noSubjects}</p>}
      <div className="grid">
        {subjects.map((s) => (
          <article key={s.id} className="card tile">
            <h2>{s.title}</h2>
            {s.level && <span className="badge info">{s.level}</span>}
            <Link href={`/catalog/${s.id}`} className="btn primary" aria-label={`${t.openSubject}: ${s.title}`}>{t.openSubject}</Link>
          </article>
        ))}
      </div>
    </Shell>
  );
}
