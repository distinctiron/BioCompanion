"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { chooseLanguage } from "../i18n/actions";
import { LABELS, type Lang } from "../i18n/labels";

/** The globe "EN" picker in the app bar: a small dropdown in place; picking switches the labels at once. */
export function LanguagePicker({ lang }: { lang: Lang }) {
  const t = LABELS[lang];
  const [open, setOpen] = useState(false);
  const [, startTransition] = useTransition();
  const router = useRouter();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);

  const pick = (l: Lang) => {
    setOpen(false);
    startTransition(async () => {
      await chooseLanguage(l);
      router.refresh();
    });
  };

  return (
    <div className="lang-picker" ref={ref}>
      <button type="button" className="btn ghost small" aria-haspopup="menu" aria-expanded={open} aria-label={`${t.language}: ${lang === "en" ? t.english : t.danish}`} onClick={() => setOpen((o) => !o)}>
        <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
          <circle cx="12" cy="12" r="9" />
          <path d="M3 12h18M12 3c2.5 2.5 3.8 5.5 3.8 9s-1.3 6.5-3.8 9c-2.5-2.5-3.8-5.5-3.8-9S9.5 5.5 12 3z" />
        </svg>
        {lang.toUpperCase()}
      </button>
      {open && (
        <ul className="lang-menu" role="menu">
          {(["en", "da"] as const).map((l) => (
            <li key={l} role="none">
              <button type="button" role="menuitemradio" aria-checked={l === lang} onClick={() => pick(l)}>
                {l === "en" ? LABELS.en.english : LABELS.da.danish}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
