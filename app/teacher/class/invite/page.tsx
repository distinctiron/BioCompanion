import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { app } from "@/app-context";
import { classes, inviteLinkFor, joiningOpen } from "@/class";
import { resetJoinCode, sendInvites } from "../actions";
import { labels } from "@/i18n/server";
import { CopyButton } from "./CopyButton";

/** InviteStudents: the Join code, the Invite link, and invites by email. */
export default async function InviteStudentsPage({ searchParams }: { searchParams: Promise<{ sent?: string; problem?: string }> }) {
  const me = await requireRole("Teacher");
  const { db, settings } = await app();
  const klass = await classes(db).get();
  if (!klass) redirect("/teacher/class");
  const link = inviteLinkFor(klass, settings, await headers());
  const { t } = await labels(me);
  const { sent, problem } = await searchParams;
  return (
    <Shell person={me} active="/teacher/class/invite">
      <div className="page-head">
        <h1>{t.inviteStudents}</h1>
        <span className="spacer" />
        <span className="badge">{klass.name}</span>
      </div>
      <div className="stack">
        {!joiningOpen(klass) && (
          <div role="alert" className="alert warning">{t.joiningClosedAlert} <Link href="/teacher/class">{t.changeInClassSetup}</Link>.</div>
        )}
        <section className="card" aria-labelledby="code-h">
          <h2 id="code-h">{t.joinCode}</h2>
          <div className="row">
            <p className="code" data-testid="join-code">{klass.joinCode}</p>
            <CopyButton value={klass.joinCode} label={t.copyCode} doneLabel={t.copied} />
            <form action={resetJoinCode}>
              <button className="btn ghost" type="submit">{t.newCode}</button>
            </form>
          </div>
          <p className="muted">{t.joinCodeHint}</p>
        </section>
        <section className="card" aria-labelledby="link-h">
          <h2 id="link-h">{t.inviteLink}</h2>
          <div className="row">
            <label className="field grow">{t.link}<input readOnly value={link} /></label>
            <CopyButton value={link} label={t.copyLink} doneLabel={t.copied} />
          </div>
        </section>
        <section className="card" aria-labelledby="mail-h">
          <h2 id="mail-h">{t.emailInvites}</h2>
          <form action={sendInvites} className="form">
            {sent && <div role="status" className="alert info">{sent === "1" ? t.sentOne : t.sentMany.replace("{n}", sent)}</div>}
            {problem === "emails" && <div role="alert" className="alert warning">{t.emailsProblem}</div>}
            {problem === "send" && <div role="alert" className="alert warning">{t.sendProblem}</div>}
            <label className="field">{t.studentEmails}<textarea name="emails" placeholder={t.onePerLine} required /></label>
            <div className="row right"><button className="btn primary" type="submit">{t.sendInvites}</button></div>
          </form>
        </section>
        <div className="alert info">{t.studentsAlwaysStudents}</div>
        <div className="row right">
          <Link className="btn primary" href="/teacher/roster">{t.seeWhoJoined}</Link>
        </div>
      </div>
    </Shell>
  );
}
