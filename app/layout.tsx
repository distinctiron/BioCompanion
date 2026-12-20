import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "../design/tokens.css";
import "./globals.css";
import { labels } from "@/i18n/server";
import { FactoryScript } from "@/ui/FactoryScript";
import { headers } from "next/headers";
import { LAYOUT_FAILS_HEADER } from "@/check/layout-fails";

export const metadata: Metadata = { title: "Biology Companion" };
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: ReactNode }) {
  if ((await headers()).get(LAYOUT_FAILS_HEADER)) throw new Error("The shared layout failed (check mode, on purpose)");
  const { lang } = await labels();
  return (
    <html lang={lang}>
      <body>
        {children}
        <FactoryScript />
      </body>
    </html>
  );
}
