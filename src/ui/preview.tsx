import Link from "next/link";
import type { ReactNode } from "react";
import type { Labels } from "../i18n/labels";

/** Where a Student page leads, kept in Preview when the Teacher is previewing. The one place `?preview=1` is spelled. */
export function previewHref(path: string, preview: boolean): string {
  return preview ? `${path}${path.includes("?") ? "&" : "?"}preview=1` : path;
}

/** The Shell nav item a Student page lights up: Preview belongs to the Teacher's Catalog. */
export function activeNav(preview: boolean): string {
  return preview ? "/teacher/catalog" : "/catalog";
}

type T = Labels;

/** The breadcrumb of the Lesson and Exercise pages: Catalog / Subject for a Student, back to the editor in Preview. */
export function Crumbs({ preview, subject, t, trail }: { preview: boolean; subject: { id: string; title: string }; t: T; trail: ReactNode }) {
  return (
    <nav aria-label={t.breadcrumb} className="crumbs">
      {preview ? <Link href={`/teacher/catalog/${subject.id}`} className="link">{t.backToEditor}</Link> : <><Link href="/catalog" className="link">{t.catalog}</Link> <span className="muted">/ </span>
        <Link href={`/catalog/${subject.id}`} className="link">{subject.title}</Link></>}
      {trail}
    </nav>
  );
}

/** The banner Preview shows, or nothing. */
export function PreviewBanner({ preview, t }: { preview: boolean; t: T }) {
  return preview ? <p role="status" className="alert info">{t.previewBanner}</p> : null;
}

/** The badge at the head of the page: "Preview", or the Student's progress. */
export function StatusBadge({ preview, done, pending, t }: { preview: boolean; done: boolean; pending: string; t: T }) {
  return preview ? <span className="badge info">{t.preview}</span> : <span className={`badge ${done ? "ok" : "warn"}`}>{done ? t.done : pending}</span>;
}

/** The note under a result: Preview says nothing was saved; a Student is told answers are not shown. */
export function ScoreNote({ preview, t }: { preview: boolean; t: T }) {
  return <p className="muted">{preview ? t.previewScoreNote : t.answersNotShown}</p>;
}

/** The links beside an Exercise's submit button: back to the editor in Preview, to progress and the Subject for a Student. */
export function ExerciseLinks({ preview, subjectId, t }: { preview: boolean; subjectId: string; t: T }) {
  return preview ? <Link href={`/teacher/catalog/${subjectId}`} className="btn ghost">{t.backToEditor}</Link> : <>
    <Link href="/progress" className="btn ghost">{t.seeProgress}</Link>
    <Link href={`/catalog/${subjectId}`} className="btn ghost">{t.backToSubject}</Link></>;
}

/** CatalogEditor's Preview button for one Lesson or Exercise: an eye icon and "Preview", named for what it opens. */
export function PreviewLink({ path, label, t, small }: { path: string; label: string; t: T; small?: boolean }) {
  return (
    <Link href={previewHref(path, true)} className={`btn ghost${small ? " small" : ""}`} aria-label={label}>
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
        <circle cx="12" cy="12" r="3" />
      </svg>
      {t.preview}
    </Link>
  );
}
