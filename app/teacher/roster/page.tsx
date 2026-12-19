import Link from "next/link";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { app } from "@/app-context";
import { roster } from "@/roster";
import { labels } from "@/i18n/server";

const day = (d: Date, lang: string) => new Intl.DateTimeFormat(lang === "da" ? "da-DK" : "en-GB", { dateStyle: "medium", timeZone: "UTC" }).format(d);

/** ClassRoster: who has joined the Class, with name, join date and last active date only. */
export default async function ClassRosterPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const me = await requireRole("Teacher");
  const { db } = await app();
  const { t, lang } = await labels(me);
  const q = (await searchParams).q ?? "";
  const rows = await roster(db).list(q);
  return (
    <Shell person={me} active="/teacher/roster">
      <div className="page-head">
        <h1>{t.classRoster}</h1>
        <span className="spacer" />
        <Link className="btn primary" href="/teacher/class/invite">{t.inviteMore}</Link>
      </div>
      <div className="stack">
        <form method="get" className="row end">
          <label className="field grow">{t.searchByName}<input name="q" defaultValue={q} /></label>
          <button className="btn ghost" type="submit">{t.search}</button>
        </form>
        {rows.length === 0 ? (
          <p className="muted">{t.noStudentsYet}</p>
        ) : (
          <div className="table-wrap">
            <table className="table" aria-label={t.studentsTable}>
              <thead>
                <tr><th>{t.name}</th><th>{t.joined}</th><th>{t.lastActive}</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>{r.name}</td>
                    <td>{day(r.joinedAt, lang)}</td>
                    <td>{r.lastActiveAt ? day(r.lastActiveAt, lang) : t.notActiveYet}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="muted">{t.rosterPrivacy}</p>
      </div>
    </Shell>
  );
}
