import Link from "next/link";
import type { Labels } from "../i18n/labels";

/** Where a Student page leads, kept in Preview when the Teacher is previewing. The one place `?preview=1` is spelled. */
export function previewHref(path: string, preview: boolean): string {
  return preview ? `${path}${path.includes("?") ? "&" : "?"}preview=1` : path;
}

type T = Labels;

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
