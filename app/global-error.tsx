"use client";
import { useEffect, useState } from "react";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "../design/tokens.css";
import "./globals.css";
import { LABELS, langFromCookies, type Lang } from "@/i18n/labels";
import { FriendlyError } from "@/ui/FriendlyError";

/**
 * When even the shared layout fails to load (the database or settings are down), this stands in
 * for it: the friendly message in the language picked on this device, with Try again.
 */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  const [lang, setLang] = useState<Lang>("en");
  useEffect(() => {
    const fromDevice = langFromCookies(document.cookie);
    if (fromDevice) setLang(fromDevice);
  }, []);
  const t = LABELS[lang];
  return (
    <html lang={lang}>
      <body>
        <main className="content narrow">
          <FriendlyError title={t.somethingWentWrong} message={t.couldNotLoad} retryLabel={t.tryAgain} onRetry={reset} />
        </main>
      </body>
    </html>
  );
}
