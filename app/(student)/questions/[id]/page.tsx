import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import { assistantStore } from "@/app-context";
import { askedFromLabel } from "@/ui/asked-from";

export const dynamic = "force-dynamic";

/** Questions, one Conversation chosen: read again in full. Anyone else's Conversation answers 404. */
export default async function ConversationPage({ params }: { params: Promise<{ id: string }> }) {
  const me = await requireRole("Student");
  const { t } = await labels(me);
  const { id } = await params;
  const c = await (await assistantStore()).conversation(me.id, id);
  if (!c) notFound();
  const from = askedFromLabel(c.askedFrom, t);
  return (
    <Shell person={me} active="/questions">
      <div className="page-head">
        <h1>{c.messages[0]?.content}</h1>
        <span className="spacer" />
        <Link href="/questions" className="btn ghost">{t.backToMyQuestions}</Link>
      </div>
      <section className="card question" aria-labelledby="conversation-heading">
        <h2 id="conversation-heading" className="visually-hidden">{t.conversation}</h2>
        <p className="muted">{t.answeredByAssistant}{from && ` · ${from}`}</p>
        <ul className="chat" aria-label={t.conversation}>
          {c.messages.map((m, i) => (
            <li key={i} className={`chat-line ${m.role}`}>
              <strong>{m.role === "user" ? t.assistantYou : t.assistantReply}</strong>
              <span>{m.content}</span>
            </li>
          ))}
        </ul>
        <div className="question-actions">
          <Link href={`/questions?delete=${c.id}`} className="btn ghost small">{t.deleteBtn}</Link>
        </div>
      </section>
    </Shell>
  );
}
