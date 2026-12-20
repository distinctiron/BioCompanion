import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { studioStore } from "@/app-context";
import { labels } from "@/i18n/server";
import { STUDIO_KINDS, studioOpen } from "@/studio";
import { GenerationStudio } from "@/ui/GenerationStudio";
import { LanguagePicker } from "@/ui/LanguagePicker";
import { resultLabels } from "@/ui/exercise-result";
import { Logo } from "@/ui/Logo";

export const metadata = { title: "Generation studio · Biology Companion" };

/**
 * GenerationStudio (Milestone 1): the local generation studio, with no sign-in. It answers only on the
 * computer it runs on and never in the deployed app (src/studio-access.ts). ?draft=<id> reopens a draft.
 */
export default async function GenerationStudioPage({ searchParams }: { searchParams: Promise<{ draft?: string }> }) {
  if (!studioOpen(await headers())) notFound();
  const { lang, t } = await labels();
  const s = await studioStore();
  const { draft: draftId } = await searchParams;
  const opened = draftId ? await s.draft(draftId) : undefined;
  const approved = await s.approved();
  return (
    <>
      <header className="appbar">
        <a href="/studio" className="brand">
          <Logo />
          <span>Biology Companion · {t.stTitle}</span>
        </a>
        <span className="badge info">{t.stLocalBadge}</span>
        <span className="spacer" />
        <LanguagePicker lang={lang} />
      </header>
      <main className="studio">
        <GenerationStudio
          key={opened?.id ?? "new"}
          initial={opened ?? null}
          words={{
            heading: t.stHeading, make: t.stMake, newDraft: t.stNewDraft, kinds: t.stKinds, assistant: t.stAssistant, message: t.stMessage, placeholder: t.stPlaceholder, send: t.assistantSend,
            you: t.assistantYou, thinking: t.assistantThinking, aiNote: t.assistantAiNote, conversation: t.sbConversation, noConversation: t.sbNoConversation,
            preview: t.stPreview, draftBadge: t.stDraftBadge, approvedBadge: t.stApprovedBadge, studentPreview: t.stStudentPreview, previewNote: t.stPreviewNote, nothingYet: t.stNothingYet,
            reviewGate: t.stReviewGate, checked: t.stChecked, askForChanges: t.stAskForChanges, approve: t.stApprove, gateRule: t.stGateRule, notChecked: t.stNotChecked, approved: t.stApproved, changesHint: t.stChangesHint,
            feedback: t.stFeedback, useful: t.stUseful, ratings: t.stRatings, whatChange: t.stWhatChange, sendFeedback: t.stSendFeedback, feedbackSaved: t.stFeedbackSaved, feedbackFailed: t.stFeedbackFailed,
            couldNot: t.stCouldNot, unusable: t.stUnusable, blocked: t.stBlocked, retry: t.stRetry,
            frame: { loading: t.simulationLoading, failed: t.simulationFailed, title: t.simulationFrameTitle, settings: t.simulationSettings, result: t.simulationResult, needsScripts: t.simulationNeedsScripts, play: t.sbPlay, pause: t.sbPause, reset: t.sbReset },
            tryIt: {
              result: resultLabels(t), questionN: t.questionN, stepsHint: t.stepsHint, stepPosition: t.stepPosition, choosePlace: t.choosePlace,
              dragHint: t.dragHint, labelsList: t.labelsList, labelPlaced: t.labelPlaced, labelNotPlaced: t.labelNotPlaced, labelMoveKeys: t.labelMoveKeys,
              markFailed: t.stMarkFailed, markBlocked: t.stMarkBlocked,
              frame: { loading: t.simulationLoading, failed: t.simulationFailed, title: t.simulationFrameTitle, settings: t.simulationSettings, result: t.simulationResult, needsScripts: t.simulationNeedsScripts },
            },
          }}
        />
        <section className="panel" aria-labelledby="approved-h">
          <h2 id="approved-h">{t.stApprovedList}</h2>
          {approved.length === 0 ? (
            <p className="muted">{t.stNoneApproved}</p>
          ) : (
            <ul className="plain-list">
              {approved.map((d) => (
                <li key={d.id} className="row-item">
                  <span>{t.stKinds[STUDIO_KINDS.indexOf(d.kind)] ?? d.kind} · {d.request}</span>
                  <a className="link" href={`/studio?draft=${d.id}`} aria-label={`${t.stReopen}: ${d.request}`}>{t.stReopen}</a>
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="panel" aria-labelledby="plan-h">
          <h2 id="plan-h">{t.stPlan}</h2>
          <ul className="rows">
            {t.stPlanItems.map(([title, detail, status]) => (
              <li key={title} className="row-item">
                <span className="row-text"><strong>{title}</strong><span className="muted">{detail}</span></span>
                <span className="badge info">{status}</span>
              </li>
            ))}
          </ul>
          {t.stPlanNotes.map((note) => <p key={note} className="muted">{note}</p>)}
        </section>
      </main>
    </>
  );
}
