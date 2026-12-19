import { notFound } from "next/navigation";
import { checkInbox } from "@/check/mail-and-clock";

/** The check inbox: every email check mode wrote to the log instead of sending, newest first. Check mode only. */
export default async function CheckMailPage() {
  const inbox = await checkInbox();
  if (!inbox) notFound();
  return (
    <main className="content narrow">
      <h1>Check mode inbox</h1>
      <p className="muted">Emails the app would have sent. Nothing here left the app.</p>
      {inbox.length === 0 && <p>No email yet.</p>}
      {inbox.map((m, i) => (
        <article key={inbox.length - i} className="card mail">
          <h2>{m.subject}</h2>
          <p className="muted">To: {m.to}</p>
          <p className="mail-text">
            {m.text.split(/(https?:\/\/\S+)/).map((part, j) => (j % 2 ? <a key={j} href={part}>{part}</a> : part))}
          </p>
        </article>
      ))}
    </main>
  );
}
