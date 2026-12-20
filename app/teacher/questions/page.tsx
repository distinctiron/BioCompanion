import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { app, now } from "@/app-context";
import { labels } from "@/i18n/server";
import { catalog } from "@/catalog";
import { PERIODS, type Period } from "@/class-progress";
import { questionTrends, type Coverage } from "@/question-trends";
import Link from "next/link";
import { CurriculumInsights } from "@/ui/CurriculumInsights";

/**
 * QuestionQueue ("Question trends"): the Questions Students asked the Assistant, grouped by Subject, Lesson and theme
 * with how often each was asked, and the curriculum assistant. Question text is rendered as plain text; never who asked.
 */
export default async function QuestionQueuePage({ searchParams }: { searchParams: Promise<{ subject?: string; period?: string; draft?: string }> }) {
  const me = await requireRole("Teacher");
  const { t } = await labels(me);
  const { db } = await app();
  const query = await searchParams;
  const subjects = await catalog(db).published();
  const subjectId = subjects.find((s) => s.id === query.subject)?.id;
  const period: Period = PERIODS.find((p) => p === query.period) ?? "all";
  const periodLabel = { week: t.periodThisWeek, month: t.periodThisMonth, all: t.periodAllTime };
  const trends = await questionTrends(db, now).trends({ subjectId, period });
  const gaps = trends.themes.filter((x) => x.coverage === "gap").length;
  const top = trends.themes[0];
  const biggest = Math.max(1, ...trends.bySubject.map((s) => s.count));
  const themeName = (x: string | null) => x ?? t.trendsOtherTheme;
  const count = (n: number) => `${n} ${n === 1 ? t.trendsOneQuestion : t.trendsNQuestions}`;
  const subjectName = (s: string | null) => s ?? t.trendsNoSubject;
  const versus = { week: t.trendsVsLastWeek, month: t.trendsVsLastMonth, all: "" };
  const change = trends.change === null ? null : `${trends.change > 0 ? "+" : trends.change < 0 ? "−" : ""}${Math.abs(trends.change)}% ${versus[period]}`;
  const coverage: Record<Coverage, string> = { covered: t.trendsCovered, partly: t.trendsPartly, gap: t.trendsGap };
  const problem = { blocked: t.trendsDraftBlocked, unavailable: t.trendsDraftUnavailable, "no-module": t.trendsDraftNoModule, "no-questions": t.trendsDraftNone }[query.draft ?? ""];
  return (
    <Shell person={me} active="/teacher/questions">
      <div className="page-head">
        <h1>{t.trendsHeading}</h1>
        <span className="spacer" />
        <form method="get" className="row end">
          <label className="field">{t.showSubject}
            <select name="subject" defaultValue={subjectId ?? ""}>
              <option value="">{t.allSubjects}</option>
              {subjects.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
            </select>
          </label>
          <label className="field">{t.periodLabel}
            <select name="period" defaultValue={period}>
              {PERIODS.map((p) => <option key={p} value={p}>{periodLabel[p]}</option>)}
            </select>
          </label>
          <button className="btn ghost" type="submit">{t.showButton}</button>
        </form>
      </div>
      <p className="muted intro">{t.trendsIntro}</p>
      {problem && <p role="alert" className="field-error">{problem}</p>}
      <div className="grid stats" role="group" aria-label={t.trendsHeading}>
        <div className="tile"><span className="muted">{t.trendsQuestionsAsked}</span><strong className="stat">{trends.total}</strong>{change && <span className="muted">{change}</span>}</div>
        <div className="tile"><span className="muted">{t.trendsMostAsked}</span><strong className="stat">{top ? themeName(top.theme) : "–"}</strong>{top && <span className="muted">{count(top.count)}</span>}</div>
        <div className="tile"><span className="muted">{t.trendsGaps}</span><strong className="stat">{gaps}</strong><span className="muted">{t.trendsGapsHint}</span></div>
      </div>
      {trends.total === 0 ? <p className="muted">{t.trendsNone}</p> : (
        <>
          <div className="two-up even">
            <section className="panel" aria-label={t.trendsBySubject}>
              <h2>{t.trendsBySubject}</h2>
              <ul className="rows bars">
                {trends.bySubject.map((s) => (
                  <li key={s.subject ?? "none"} className="bar-row">
                    <span>{subjectName(s.subject)}</span>
                    <span className="bar" aria-hidden="true"><span style={{ width: `${(s.count * 100) / biggest}%` }} /></span>
                    <strong>{s.count}</strong>
                  </li>
                ))}
              </ul>
            </section>
            <section className="panel" aria-label={t.trendsTopTopics}>
              <h2>{t.trendsTopTopics}</h2>
              <ul className="rows">
                {trends.themes.slice(0, 5).map((x) => (
                  <li key={`${x.subject}-${x.theme}`} className="row-item"><span>{themeName(x.theme)}</span><span className="muted">{subjectName(x.subject)}</span><span className="spacer" /><strong>{x.count}</strong></li>
                ))}
              </ul>
            </section>
          </div>
          <section className="panel" aria-label={t.trendsThemes}>
            <h2>{t.trendsThemes}</h2>
            <ul className="rows" aria-label={t.trendsThemes}>
              {trends.themes.map((x) => (
                <li key={`${x.subject}-${x.theme}`} className="row-item theme-row">
                  <span className="row-text"><strong>{themeName(x.theme)}</strong> <span className="muted">{subjectName(x.subject)} · {count(x.count)}</span></span>
                  <span className={`badge ${x.coverage === "gap" ? "warn" : "ok"}`}>{coverage[x.coverage]}</span>
                  {x.subjectId ? (
                    <form action="/api/curriculum/draft" method="post" className="inline">
                      <input type="hidden" name="subject" value={x.subjectId} />
                      <input type="hidden" name="theme" value={x.theme ?? ""} />
                      <button type="submit" className={`btn small ${x.coverage === "gap" ? "primary" : "ghost"}`} aria-label={`${t.trendsDraft}: ${themeName(x.theme)}`}><Sparkles />{t.trendsDraft}</button>
                    </form>
                  ) : (
                    // Questions asked outside any Subject have no Module to draft into: the Teacher picks one in the catalog editor.
                    <Link href="/teacher/catalog" className={`btn small ${x.coverage === "gap" ? "primary" : "ghost"}`} aria-label={`${t.trendsDraft}: ${themeName(x.theme)}`}><Sparkles />{t.trendsDraft}</Link>
                  )}
                </li>
              ))}
            </ul>
          </section>
          <section className="panel" aria-label={t.trendsQuestionList}>
            <h2>{t.trendsQuestionList}</h2>
            <ul className="rows" aria-label={t.trendsQuestionList}>
              {trends.questions.map((q) => (
                <li key={`${q.subject}-${q.lesson}-${q.text}`} className="row-item question-row">
                  <span className="row-text"><span className="question-text">{q.text}</span> <span className="muted">{[subjectName(q.subject), q.lesson, q.theme === null ? t.trendsOtherTheme : q.theme].filter(Boolean).join(" · ")}</span></span>
                  <span className="badge">{t.trendsAskedTimes} {q.count}×</span>
                </li>
              ))}
            </ul>
          </section>
        </>
      )}
      <CurriculumInsights
        subjectId={subjectId}
        words={{
          heading: t.trendsInsights, you: t.assistantYou, reply: t.assistantReply, thinking: t.assistantThinking, message: t.trendsMessage, placeholder: t.trendsPlaceholder, send: t.assistantSend,
          aiNote: t.assistantAiNote, couldNot: t.assistantCouldNot, paused: t.assistantPaused, blocked: t.trendsBlocked,
          quick: [
            { label: t.trendsSummarize, text: t.trendsSummarizeText },
            { label: t.trendsGroup, text: t.trendsGroupText },
            { label: t.trendsSuggest, text: t.trendsSuggestText },
          ],
        }}
      />
    </Shell>
  );
}

/** The sparkles icon of the draft buttons (as Lucide draws it). */
function Sparkles() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d="M9.94 15.5A2 2 0 0 0 8.5 14.06l-6.14-1.58a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.14a.5.5 0 0 1 .96 0l1.58 6.14a2 2 0 0 0 1.44 1.44l6.14 1.58a.5.5 0 0 1 0 .96L15.5 14.06a2 2 0 0 0-1.44 1.44l-1.58 6.14a.5.5 0 0 1-.96 0z" />
      <path d="M20 3v4M22 5h-4M4 17v2M5 18H3" />
    </svg>
  );
}
