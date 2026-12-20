import Link from "next/link";
import type { PageFrame } from "./preview-view";

/** The breadcrumb of a Student page: its links (Catalog / Subject, or back to the editor in Preview), then where the page is. */
export function Crumbs({ crumbs, label, children }: { crumbs: PageFrame["crumbs"]; label: string; children?: React.ReactNode }) {
  return (
    <nav aria-label={label} className="crumbs">
      {crumbs.map((c, i) => <span key={c.href}>{i > 0 && <span className="muted"> / </span>}<Link href={c.href} className="link">{c.label}</Link></span>)}
      {children}
    </nav>
  );
}

/** The page's title with its badge, and the banner above it when there is one. */
export function PageHead({ frame, title }: { frame: PageFrame; title: string }) {
  return (
    <>
      {frame.banner && <p role="status" className="alert info">{frame.banner}</p>}
      <div className="page-head">
        <h1>{title}</h1>
        <span className="spacer" />
        <span className={`badge ${frame.badge.tone}`}>{frame.badge.text}</span>
      </div>
    </>
  );
}

/** A row of quiet link buttons. */
export function LinkButtons({ links }: { links: { href: string; label: string }[] }) {
  return <>{links.map((l) => <Link key={l.href + l.label} href={l.href} className="btn ghost">{l.label}</Link>)}</>;
}
