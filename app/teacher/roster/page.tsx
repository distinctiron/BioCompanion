import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { app } from "@/app-context";
import { roster } from "@/roster";
import { labels } from "@/i18n/server";
import { formatDate } from "@/i18n/format";


/**
 * ClassRoster: who has joined the Class, with name, join date and last active date only. Remove on a
 * row opens the RemoveStudent confirmation (?remove=<id>); the account is deleted only once
 * "Remove and delete account" is clicked. A Student not in the Class answers 404.
 */
export default async function ClassRosterPage({ searchParams }: { searchParams: Promise<{ q?: string; remove?: string; removed?: string }> }) {
  const me = await requireRole("Teacher");
  const { db } = await app();
  const { t, lang } = await labels(me);
  const { q = "", remove, removed } = await searchParams;
  const rows = await roster(db).list(q);
  const toRemove = remove ? (q ? (await roster(db).list()) : rows).find((r) => r.id === remove) : undefined;
  if (remove && !toRemove) notFound();
  const here = (extra: Record<string, string> = {}) => {
    const query = new URLSearchParams({ ...(q ? { q } : {}), ...extra }).toString();
    return query ? `/teacher/roster?${query}` : "/teacher/roster";
  };
  return (
    <Shell person={me} active="/teacher/roster">
      <div className="page-head">
        <h1>{t.classRoster}</h1>
        <span className="spacer" />
        <Link className="btn primary" href="/teacher/class/invite">{t.inviteMore}</Link>
      </div>
      <div className="stack">
        {removed && <p className="alert info" role="status">{t.studentRemoved}</p>}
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
                <tr><th>{t.name}</th><th>{t.joined}</th><th>{t.lastActive}</th><th>{t.actions}</th></tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id}>
                    <td>{r.name}</td>
                    <td>{formatDate(r.joinedAt, lang)}</td>
                    <td>{r.lastActiveAt ? formatDate(r.lastActiveAt, lang) : t.notActiveYet}</td>
                    <td>
                      <Link href={here({ remove: r.id })} className="btn ghost small" scroll={false} aria-label={t.removeStudentNamed.replace("{name}", r.name)}>
                        {t.removeStudent}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <p className="muted">{t.rosterPrivacy}</p>
      </div>
      {toRemove && (
        <div className="confirm-backdrop">
          <dialog open className="confirm-dialog" aria-labelledby="remove-student-heading">
            <h2 id="remove-student-heading">{t.removeStudentHeading.replace("{name}", toRemove.name)}</h2>
            <div className="alert warning" role="alert">
              <strong>{t.cannotBeUndone}</strong>
              <p>{t.removeStudentWarning}</p>
            </div>
            <div className="confirm-actions">
              <Link href={here()} className="btn ghost" scroll={false} autoFocus>{t.cancel}</Link>
              <form method="post" action={`/api/roster/${toRemove.id}/remove`}>
                <button type="submit" className="btn danger">{t.removeAndDelete}</button>
              </form>
            </div>
          </dialog>
        </div>
      )}
    </Shell>
  );
}
