import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import { assistantStore } from "@/app-context";
import { askedFromLabel } from "@/ui/asked-from";

export const dynamic = "force-dynamic";

const PER_PAGE = 10;

/**
 * Questions (My questions): the Student's own past Conversations, the latest first, each to View again or Delete.
 * Delete opens the DeleteConversation confirmation (?delete=<id>); nothing is deleted until it is confirmed,
 * and a Conversation that is not this Student's answers 404.
 */
export default async function QuestionsPage({ searchParams }: { searchParams: Promise<{ page?: string; delete?: string; deleted?: string }> }) {
  const me = await requireRole("Student");
  const { t } = await labels(me);
  const { page: pageParam, delete: deleting, deleted } = await searchParams;
  const store = await assistantStore();
  const all = await store.conversations(me.id);
  const pages = Math.max(1, Math.ceil(all.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number.parseInt(pageParam ?? "1", 10) || 1));
  const shown = all.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((c) => ({ ...c, from: askedFromLabel(c.askedFrom, t) }));
  const toDelete = deleting ? await store.conversation(me.id, deleting) : undefined;
  if (deleting && !toDelete) notFound();
  const here = (extra: Record<string, string> = {}) => {
    const query = new URLSearchParams({ ...(page > 1 ? { page: String(page) } : {}), ...extra }).toString();
    return query ? `/questions?${query}` : "/questions";
  };
  return (
    <Shell person={me} active="/questions">
      <div className="page-head">
        <h1>{t.myPastQuestions}</h1>
        <span className="spacer" />
        <Link href="/catalog" className="btn ghost">{t.backToCatalog}</Link>
      </div>
      {deleted && <div className="alert info" role="status">{t.conversationDeleted}</div>}
      <section className="questions" aria-labelledby="past-questions-heading">
        <h2 id="past-questions-heading" className="visually-hidden">{t.yourPastQuestions}</h2>
        {all.length === 0 ? (
          <p className="muted">{t.noQuestionsYet}</p>
        ) : (
          <ul className="plain-list" aria-label={t.yourPastQuestions}>
            {shown.map((c) => (
              <li key={c.id} className="card question">
                <div className="question-text">
                  <strong>{c.messages[0]?.content}</strong>
                  <span className="muted">{t.answeredByAssistant}{c.from && ` · ${c.from}`}</span>
                </div>
                <span className="question-actions">
                  <Link href={`/questions/${c.id}`} className="btn ghost small">{t.viewBtn}</Link>
                  <Link href={here({ delete: c.id })} className="btn ghost small" scroll={false}>{t.deleteBtn}</Link>
                </span>
              </li>
            ))}
          </ul>
        )}
        {pages > 1 && (
          <nav className="pagination" aria-label={t.yourPastQuestions}>
            {page > 1 ? <Link href={page === 2 ? "/questions" : `/questions?page=${page - 1}`} className="btn ghost small">{t.previousPage}</Link> : <span />}
            <span className="muted">{t.pageOf.replace("{page}", String(page)).replace("{pages}", String(pages))}</span>
            {page < pages ? <Link href={`/questions?page=${page + 1}`} className="btn ghost small">{t.nextPage}</Link> : <span />}
          </nav>
        )}
        {all.length > 0 && <p className="muted small-print">{t.conversationsKept}</p>}
      </section>
      {toDelete && (
        <div className="confirm-backdrop">
          <dialog open className="confirm-dialog" aria-labelledby="delete-conversation-heading">
            <h2 id="delete-conversation-heading">{t.deleteConversationHeading}</h2>
            <p>{toDelete.messages[0]?.content}</p>
            <div className="alert warning" role="alert">
              <strong>{t.cannotBeUndone}</strong>
              <p>{t.deleteConversationWarning}</p>
            </div>
            <div className="confirm-actions">
              <Link href={here()} className="btn ghost" scroll={false} autoFocus>{t.cancel}</Link>
              <form method="post" action={`/api/assistant/conversations/${toDelete.id}/delete`}>
                <button type="submit" className="btn danger">{t.deleteConversation}</button>
              </form>
            </div>
          </dialog>
        </div>
      )}
    </Shell>
  );
}
