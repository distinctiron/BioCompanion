import type { Metadata } from "next";
import type { ReactNode } from "react";
import "@fontsource/outfit/400.css";
import "@fontsource/outfit/500.css";
import "@fontsource/outfit/600.css";
import "../design/tokens.css";
import "./globals.css";
import { labels } from "@/i18n/server";
import { FactoryScript } from "@/ui/FactoryScript";

export const metadata: Metadata = { title: "Biology Companion" };
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: { children: ReactNode }) {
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
