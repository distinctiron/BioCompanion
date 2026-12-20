import Link from "next/link";
import { notFound } from "next/navigation";
import { cookies } from "next/headers";
import { Shell } from "@/ui/Shell";
import { studentOrPreview } from "@/ui/access";
import { labels } from "@/i18n/server";
import type { Labels } from "@/i18n/labels";
import { exerciseView } from "@/ui/preview-view";
import { Crumbs, LinkButtons, PageHead } from "@/ui/page-frame";
import { AnswerAlerts, ResultPanel, resultLabels } from "@/ui/exercise-result";
import { PreviewAnswerForm } from "@/ui/PreviewAnswerForm";
import { app, library } from "@/app-context";
import { LabelBoard } from "@/ui/LabelBoard";
import { PointingStage } from "@/ui/PointingStage";
import { VisualizationView } from "@/ui/VisualizationView";
import type { StudentExercise } from "@/exercises";
import type { Visualization } from "@/media";
import { flags } from "@/flags";
import { simulationDocument } from "@/simulation";
import { SimulationFrame } from "@/ui/SimulationFrame";
import { previewAnswer } from "./actions";

/** The answer's fields for each type of Exercise: the same for a Student and in Preview. */
function AnswerControls({ exercise, t, typed, picture, viz, vizUrl }: { exercise: StudentExercise["exercise"]; t: Labels; typed: string; picture?: { url: string; title: string }; viz?: Visualization; vizUrl: string }) {
  /** The questions placed beside a Visualization or a Simulation: they give the Score. */
  const beside = exercise.questions.map((q, i) => (
    <fieldset key={i} className="choices">
      <legend><h3>{t.questionN} {i + 1}: {q.text}</h3></legend>
      {q.format === "true-false" ? (
        <>
          <label className="check"><input type="radio" name={`answer${i}`} value="true" />{t.trueLabel}</label>
          <label className="check"><input type="radio" name={`answer${i}`} value="false" />{t.falseLabel}</label>
        </>
      ) : (
        (q.options ?? []).map((o, k) => <label key={k} className="check"><input type="radio" name={`answer${i}`} value={k} />{o}</label>)
      )}
    </fieldset>
  ));
  if (exercise.type === "visualization") return (
    <>
      <h2>{exercise.prompt}</h2>
      {viz && exercise.visualization?.clickable ? (
        <PointingStage
          viz={{ id: viz.id, title: viz.title, kind: viz.kind, url: vizUrl }}
          mode="click"
          turn={exercise.visualization.rotate}
          labels={{ surface: t.clickSurface, marked: "", notMarked: "", clear: "", clicked: t.spotChosen, notClicked: t.spotNotChosen, modelHint: t.modelHint, point: t.pointAtSpot, startView: t.startViewNote }}
        />
      ) : viz ? (
        <>
          <VisualizationView viz={viz} url={vizUrl} t={t} />
          <p className="muted">{t.videoAnswerNote}</p>
        </>
      ) : null}
      {beside}
    </>
  );
  if (exercise.type === "simulation") return (
    <>
      <h2>{exercise.prompt}</h2>
      {exercise.simulation && (
        <SimulationFrame
          doc={simulationDocument(exercise.simulation)}
          adjustable={exercise.simulation.adjustable}
          words={{ loading: t.simulationLoading, failed: t.simulationFailed, title: t.simulationFrameTitle, settings: t.simulationSettings, result: t.simulationResult, needsScripts: t.simulationNeedsScripts }}
        />
      )}
      {beside}
    </>
  );
  if (exercise.type === "short-answer") return (
    <>
      <h2>{exercise.prompt}</h2>
      <label className="field">{t.yourAnswer}<textarea name="answer" defaultValue={typed} required /></label>
    </>
  );
  const pictureUrl = picture?.url;
  return (
    <>
      {exercise.type === "multiple-choice" && (
        <fieldset className="choices">
          <legend><h2>{exercise.prompt}</h2></legend>
          {exercise.options.map((o, i) => (
            <label key={i} className="check"><input type="radio" name="choice" value={i} />{o}</label>
          ))}
        </fieldset>
      )}
      {exercise.type !== "multiple-choice" && <h2>{exercise.prompt}</h2>}
      {exercise.questions?.map((q, i) => (
        <fieldset key={i} className="choices">
          <legend><h3>{i + 1}. {q.text}</h3></legend>
          {(q.format === "true-false" ? [t.trueWord, t.falseWord] : q.choices ?? []).map((c, j) => (
            <label key={j} className="check"><input type="radio" name={`q${i}`} value={j} />{c}</label>
          ))}
        </fieldset>
      ))}
      {exercise.steps && (
        <fieldset className="choices">
          <legend className="muted">{t.stepsHint}</legend>
          {exercise.steps.map((step, j) => (
            <div key={j} className="order-row">
              <span>{step}</span>
              <select className="select" name={`pos${j}`} defaultValue="" aria-label={`${t.stepPosition} ${step}`}>
                <option value="">{t.choosePlace}</option>
                {exercise.steps!.map((_, k) => <option key={k} value={k + 1}>{k + 1}</option>)}
              </select>
            </div>
          ))}
        </fieldset>
      )}
      {exercise.labels && (pictureUrl && picture
        ? <LabelBoard url={pictureUrl} title={picture.title} labels={exercise.labels} hint={t.dragHint} listLabel={t.labelsList} placedText={t.labelPlaced} notPlacedText={t.labelNotPlaced} moveText={t.labelMoveKeys} />
        : <p role="alert" className="alert warning">{t.imageGone}</p>)}
    </>
  );
}

/**
 * Exercise: a Published Exercise a Student answers, or the Teacher's Preview of one (a Draft too).
 * The page is given the question and the option texts only; the result shows the score and which
 * parts were right or wrong, never the answer.
 */
export default async function ExercisePage({ params, searchParams }: { params: Promise<{ id: string; exerciseId: string }>; searchParams: Promise<{ choose?: string; rephrase?: string; preview?: string; flag?: string }> }) {
  const sp = await searchParams;
  const { me, preview } = await studentOrPreview(sp.preview);
  const { t } = await labels(me);
  const { id, exerciseId } = await params;
  const view = await exerciseView(me.id, preview, id, exerciseId, t);
  if (!view) notFound();
  const { exercise, module, lesson, result, form } = view;
  const lib = await library();
  const found = exercise.visualizationId ? await lib.get(exercise.visualizationId) : undefined;
  const picture = found?.kind === "image" ? { url: (await lib.link(found.id)).url, title: found.title } : undefined;
  const viz = exercise.visualization ? await lib.get(exercise.visualization.id) : undefined;
  const vizUrl = viz ? (await lib.link(viz.id)).url : "";
  // A Student's own Flag on the latest Attempt; Preview has no Attempt, so no Flag.
  const flagging = form.kind === "attempt" && result
    ? { flag: await flags((await app()).db).forExercise(me.id, exerciseId), refused: !!sp.flag, action: `/api/exercises/${exerciseId}/flag` }
    : undefined;
  const short = exercise.type === "short-answer";
  // A blocked answer is not stored: what was typed comes back, for a minute, in a cookie of the browser.
  const typed = short && sp.rephrase ? decodeURIComponent((await cookies()).get("answer-draft")?.value ?? "") : "";
  const rt = resultLabels(t);
  const controls = <AnswerControls exercise={exercise} t={t} typed={typed} picture={picture} viz={viz} vizUrl={vizUrl} />;
  return (
    <Shell person={me} active={view.nav}>
      <Crumbs crumbs={view.crumbs} label={t.breadcrumb}>
        {lesson && view.lessonHref && <><span className="muted"> / </span><Link href={view.lessonHref} className="link">{lesson.title}</Link></>}
        <span className="muted"> / {exercise.title}</span>
      </Crumbs>
      <PageHead frame={view} title={`${t.exercise}: ${exercise.title}`} />
      <p><span className="badge info">{t.inModule} {module.name}{lesson ? ` · ${t.inLesson} ${lesson.title}` : ""}</span></p>
      {exercise.instructions && <p className="prose">{exercise.instructions}</p>}
      {form.kind === "preview" ? (
        <PreviewAnswerForm action={previewAnswer.bind(null, exercise.id)} title={exercise.title} short={short} everything={exercise.type === "visualization" || exercise.type === "simulation"} note={view.note} links={view.links} t={rt}>{controls}</PreviewAnswerForm>
      ) : (
        <>
          {result && <ResultPanel result={result} short={short} note={view.note} t={rt} flagging={flagging} />}
          <form action={form.action} method="post" className="form panel" aria-label={exercise.title}>
            {controls}
            <AnswerAlerts short={short} everything={exercise.type === "visualization" || exercise.type === "simulation"} choose={!!sp.choose} rephrase={!!sp.rephrase} t={rt} />
            {view.asksReasoning && <>
              <label className="field">{t.explainReasoning}<textarea name="reasoning" /></label>
              <p className="muted">{t.reasoningKept}</p></>}
            <div className="actions">
              <button type="submit" className="btn primary">{result ? t.tryAgain : t.checkAnswer}</button>
              <LinkButtons links={view.links} />
            </div>
          </form>
        </>
      )}
    </Shell>
  );
}
