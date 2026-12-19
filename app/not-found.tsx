import Link from "next/link";
import { labels } from "@/i18n/server";

export default async function NotFound() {
  const { t } = await labels();
  return (
    <main className="content narrow">
      <h1>{t.notFound}</h1>
      <Link className="link" href="/">
        {t.appName}
      </Link>
    </main>
  );
}
