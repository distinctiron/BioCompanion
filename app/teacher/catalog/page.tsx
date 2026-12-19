import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";

/** CatalogEditor: the Teacher's start page. The editor itself comes with ticket 05. */
export default async function CatalogEditorPage() {
  const me = await requireRole("Teacher");
  const { t } = await labels(me);
  return (
    <Shell person={me} active="/teacher/catalog">
      <div className="page-head">
        <h1>{t.catalog}</h1>
      </div>
    </Shell>
  );
}
