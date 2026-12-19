import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import { assistantStore } from "@/app-context";

export const dynamic = "force-dynamic";

/** Questions: the Student's own past Conversations with the Assistant, the latest first, each to read again. */
export default async function QuestionsPage() {
  const me = await requireRole("Student");
  const { t } = await labels(me);
  const conversations = await (await assistantStore()).conversations(me.id);
  return (
    <Shell person={me} active="/questions">
      <div className="page-head"><h1>{t.myPastQuestions}</h1></div>
      {conversations.length === 0 ? (
        <p className="muted">{t.noQuestionsYet}</p>
      ) : (
        <ul className="plain-list" aria-label={t.myPastQuestions}>
          {conversations.map((c) => (
            <li key={c.id} className="card question">
              <details>
                <summary>
                  <strong>{c.messages[0]?.content}</strong>
                  <span className="muted"> {t.answeredByAssistant} · {c.pageLabel}</span>
                </summary>
                <ul className="chat">
                  {c.messages.map((m, i) => (
                    <li key={i} className={`chat-line ${m.role}`}>
                      <strong>{m.role === "user" ? t.assistantYou : t.assistantReply}</strong>
                      <span>{m.content}</span>
                    </li>
                  ))}
                </ul>
              </details>
            </li>
          ))}
        </ul>
      )}
    </Shell>
  );
}
