import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";

/** Catalog: the Student's start page. Its subjects come with ticket 05. */
export default async function CatalogPage() {
  const me = await requireRole("Student");
  const { t } = await labels(me);
  return (
    <Shell person={me} active="/catalog">
      <div className="page-head">
        <h1>{t.subjects}</h1>
      </div>
    </Shell>
  );
}
