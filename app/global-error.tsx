"use client";
import { useEffect, useState } from "react";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "../design/tokens.css";
import "./globals.css";
import { LABELS, langFromCookies, type Lang } from "@/i18n/labels";
import { FriendlyError } from "@/ui/FriendlyError";
import { FactoryScriptInBrowser } from "@/ui/FactoryScriptInBrowser";

/**
 * When even the shared layout fails to load (the database or settings are down), this stands in
 * for it: the friendly message in the language picked on this device, with Try again. The server sends
 * only an empty shell then, so the browser renders this page alone.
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
          {/* A full page load, not a client navigation: the layout this page stands in for has failed. */}
          <p className="way-back">
            <a className="link" href="/">
              {t.goToStart}
            </a>
          </p>
        </main>
        <FactoryScriptInBrowser />
      </body>
    </html>
  );
}
