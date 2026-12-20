"use client";
import { useEffect, useState } from "react";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "../design/tokens.css";
import "./globals.css";
import { LABELS, langFromCookies, type Lang } from "@/i18n/labels";
import { FriendlyError } from "@/ui/FriendlyError";
import { FactoryScript } from "@/ui/FactoryScript";
import { inFactoryEnv } from "@/settings";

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
  // On the server the environment decides; in the browser (where it is not readable) the page keeps
  // what the server decided, so hydrating does not drop the factory's script.
  const [inFactory] = useState(() =>
    typeof window === "undefined"
      ? inFactoryEnv()
      : document.querySelector('script[src="/__factory/overlay.js"]') !== null,
  );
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
        {inFactory && <FactoryScript always />}
      </body>
    </html>
  );
}
