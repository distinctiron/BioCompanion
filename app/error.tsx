"use client";
import { useEffect, useState } from "react";
import { LABELS, isLang, type Lang } from "@/i18n/labels";
import { FriendlyError } from "@/ui/FriendlyError";

/** A page that fails to load: a friendly message in the chosen language, with Try again. */
export default function PageError({ reset }: { error: Error; reset: () => void }) {
  const [lang, setLang] = useState<Lang>("en");
  useEffect(() => {
    const l = document.documentElement.lang;
    if (isLang(l)) setLang(l);
  }, []);
  const t = LABELS[lang];
  return (
    <main className="content narrow">
      <FriendlyError title={t.somethingWentWrong} message={t.couldNotLoad} retryLabel={t.tryAgain} onRetry={reset} />
    </main>
  );
}
