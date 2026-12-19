import Link from "next/link";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { app } from "@/app-context";
import { classes, inviteLink, joiningOpen } from "@/class";
import { resetJoinCode, sendInvites } from "../actions";
import { CopyButton } from "./CopyButton";

/** InviteStudents: the Join code, the Invite link, and invites by email. */
export default async function InviteStudentsPage({ searchParams }: { searchParams: Promise<{ sent?: string; problem?: string }> }) {
  const me = await requireRole("Teacher");
  const { db, settings } = await app();
  const c = await classes(db).get();
  if (!c) redirect("/teacher/class");
  const h = await headers();
  const origin = settings.appUrl ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
  const link = inviteLink(origin, c.joinCode);
  const { sent, problem } = await searchParams;
  return (
    <Shell person={me} active="/teacher/class/invite">
      <div className="page-head">
        <h1>Invite students</h1>
        <span className="spacer" />
        <span className="badge">{c.name}</span>
      </div>
      <div className="stack">
        {!joiningOpen(c) && (
          <div role="alert" className="alert warning">Joining is closed. <Link href="/teacher/class">Change this in Class setup</Link>.</div>
        )}
        <section className="card" aria-labelledby="code-h">
          <h2 id="code-h">Join code</h2>
          <div className="row">
            <p className="code" data-testid="join-code">{c.joinCode}</p>
            <CopyButton value={c.joinCode} label="Copy code" />
            <form action={resetJoinCode}>
              <button className="btn ghost" type="submit">New code</button>
            </form>
          </div>
          <p className="muted">Students enter this code on the Join class page to get in. Nobody can sign up without it. A new code stops the old one and its link working.</p>
        </section>
        <section className="card" aria-labelledby="link-h">
          <h2 id="link-h">Invite link</h2>
          <div className="row">
            <label className="field grow">Link<input readOnly value={link} /></label>
            <CopyButton value={link} label="Copy link" />
          </div>
        </section>
        <section className="card" aria-labelledby="mail-h">
          <h2 id="mail-h">Email invites</h2>
          <form action={sendInvites} className="form">
            {sent && <div role="status" className="alert info">Sent {sent} {sent === "1" ? "invite" : "invites"}</div>}
            {problem === "emails" && <div role="alert" className="alert warning">Write one valid email on each line.</div>}
            {problem === "send" && <div role="alert" className="alert warning">The invites could not be sent just now. Try again.</div>}
            <label className="field">Student emails<textarea name="emails" placeholder="One email per line" required /></label>
            <div className="row right"><button className="btn primary" type="submit">Send invites</button></div>
          </form>
        </section>
        <div className="alert info">Students always join as students. Only you have teacher access.</div>
        <div className="row right">
          <Link className="btn primary" href="/teacher/roster">See who has joined</Link>
        </div>
      </div>
    </Shell>
  );
}
