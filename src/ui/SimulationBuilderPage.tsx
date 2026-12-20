import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "./Shell";
import { requireRole } from "./access";
import { labels } from "../i18n/server";
import { app } from "../app-context";
import { catalog } from "../catalog";
import { exercises } from "../exercises";
import { STARTER } from "../simulation-assistant";
import { SimulationBuilder } from "./SimulationBuilder";

/** SimulationBuilder: the Teacher builds the Simulation of a Simulation Exercise with the Simulation assistant (see ./SimulationBuilder). */
export async function SimulationBuilderPage({ subjectId, exerciseId }: { subjectId: string; exerciseId: string }) {
  const me = await requireRole("Teacher");
  const { t } = await labels(me);
  const db = (await app()).db;
  const subject = await catalog(db).subject(subjectId);
  const exercise = subject ? await exercises(db).get(exerciseId) : undefined;
  if (!subject || !exercise || exercise.type !== "simulation") notFound();
  const saved = exercise.settings?.simulation;
  const back = `/teacher/catalog/${subject.id}/exercises/${exercise.id}`;
  return (
    <Shell person={me} active="/teacher/catalog">
      <nav aria-label={t.breadcrumb} className="crumbs">
        <Link href="/teacher/catalog" className="link">{t.catalog}</Link> <span className="muted">/ </span>
        <Link href={`/teacher/catalog/${subject.id}`} className="link">{subject.title}</Link> <span className="muted">/ </span>
        <Link href={back} className="link">{exercise.title}</Link> <span className="muted">/ </span>
        <span aria-current="page">{t.sbSimulation}</span>
      </nav>
      <SimulationBuilder
        exerciseId={exercise.id}
        backHref={back}
        heading={t.simulationBuilder}
        initial={saved && saved.code !== STARTER.code ? saved : null}
        words={{
          describe: t.sbDescribe, send: t.assistantSend, resend: t.sbResend, aiNote: t.assistantAiNote, conversation: t.sbConversation, you: t.assistantYou, assistant: t.sbAssistant, thinking: t.assistantThinking,
          blocked: t.sbBlocked, couldNot: t.sbCouldNot, unusable: t.sbUnusable, previewHeading: t.sbPreview, nothingYet: t.sbNothingYet, chooseHeading: t.sbChooseHeading, chooseHint: t.sbChooseHint, canChange: t.sbCanChange,
          save: t.sbSave, saved: t.sbSaved, saveFailed: t.sbSaveFailed, back: t.sbBack, placeholder: t.sbPlaceholder,
          versions: t.sbVersions, versionN: t.sbVersionN, current: t.sbCurrent, restore: t.sbRestore, questionsTitle: t.sbQuestionsTitle, questionsBody: t.sbQuestionsBody, noConversation: t.sbNoConversation,
          frame: { loading: t.simulationLoading, failed: t.simulationFailed, title: t.simulationFrameTitle, settings: t.simulationSettings, result: t.simulationResult, needsScripts: t.simulationNeedsScripts, play: t.sbPlay, pause: t.sbPause, reset: t.sbReset },
        }}
      />
    </Shell>
  );
}
