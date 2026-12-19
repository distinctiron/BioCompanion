import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import { app, library } from "@/app-context";
import { exercises } from "@/exercises";
import { PointingStage } from "@/ui/PointingStage";
import { VisualizationView } from "@/ui/VisualizationView";
import { LabelBoard } from "@/ui/LabelBoard";
import { cookies } from "next/headers";
import { flags } from "@/flags";
import { simulationDocument } from "@/simulation";
import { SimulationFrame } from "@/ui/SimulationFrame";

/**
 * Exercise: a Published Exercise a Student answers. The page is given the question and the option
 * texts only; the result shows the score and which parts were right or wrong, never the answer.
 */
export default async function ExercisePage({ params, searchParams }: { params: Promise<{ id: string; exerciseId: string }>; searchParams: Promise<{ choose?: string; rephrase?: string; flag?: string }> }) {
  const me = await requireRole("Student");
  const { t } = await labels(me);
  const { id, exerciseId } = await params;
  const { choose, rephrase, flag: flagError } = await searchParams;
  const x = exercises((await app()).db);
  const view = await x.forStudent(exerciseId);
  if (!view || view.subject.id !== id) notFound();
  const { exercise, subject, module, lesson } = view;
  const result = await x.latest(me.id, exerciseId);
  const flag = result ? await flags((await app()).db).forExercise(me.id, exerciseId) : undefined;
  const lib = await library();
  const viz = exercise.visualization ? await lib.get(exercise.visualization.id) : undefined;
  const vizUrl = viz ? (await lib.link(viz.id)).url : "";
  const picture = exercise.visualizationId ? await lib.get(exercise.visualizationId) : undefined;
  const pictureUrl = picture?.kind === "image" ? (await lib.link(picture.id)).url : undefined;
  const short = exercise.type === "short-answer";
  // A blocked answer is not stored: what was typed comes back, for a minute, in a cookie of the browser.
  const typed = short && rephrase ? decodeURIComponent((await cookies()).get("answer-draft")?.value ?? "") : "";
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
  return (
    <Shell person={me} active="/catalog">
      <nav aria-label={t.breadcrumb} className="crumbs">
        <Link href="/catalog" className="link">{t.catalog}</Link> <span className="muted">/ </span>
        <Link href={`/catalog/${subject.id}`} className="link">{subject.title}</Link>
        {lesson && <> <span className="muted">/ </span><Link href={`/catalog/${subject.id}/lessons/${lesson.id}`} className="link">{lesson.title}</Link></>}
        <span className="muted"> / {exercise.title}</span>
      </nav>
      <div className="page-head">
        <h1>{t.exercise}: {exercise.title}</h1>
        <span className="spacer" />
        <span className={`badge ${result ? "ok" : "warn"}`}>{result ? t.done : t.notStarted}</span>
      </div>
      <p><span className="badge info">{t.inModule} {module.name}{lesson ? ` · ${t.inLesson} ${lesson.title}` : ""}</span></p>
      {exercise.instructions && <p className="prose">{exercise.instructions}</p>}
      {result && (
        <section className="panel" aria-label={t.yourResult}>
          <div className="page-head">
            {result.score === null ? <h2>{t.yourResult}</h2> : <h2>{t.scoreIs}: {result.score}%</h2>}
            <span className="spacer" />
            {result.aiMarked && <span className="badge info">{t.aiMarked}</span>}
            <span className={`badge ${result.score === 100 ? "ok" : "warn"}`}>{result.score === null ? t.awaitingMarking : `${result.score}%`}</span>
          </div>
          {result.awaiting && <p>{t.awaitingNote}</p>}
          {short && result.answer && <p className="muted">{t.yourAnswer}: {result.answer}</p>}
          {!result.awaiting && (
          <ul className="rows" aria-label={t.yourResult}>
            {result.parts.map((p, i) => (
              <li key={i} className="row-item">
                <span>{p.label}</span>
                <span className="spacer" />
                <span className={`badge ${p.correct ? "ok" : "warn"}`}>{p.mark ? (p.mark === "right" ? `✓ ${t.markRight}` : p.mark === "partly" ? `◐ ${t.markPartly}` : `✗ ${t.markWrong}`) : p.correct ? `✓ ${t.right}` : `✗ ${t.incorrect}`}</span>
              </li>
            ))}
          </ul>
          )}
          {result.feedback && <p>{result.feedback}</p>}
          {result.reasoning && <p className="muted">{t.yourReasoning}: {result.reasoning}</p>}
          {flag && (
            <p><span className={`badge ${flag.status === "changed" ? "ok" : "info"}`}>{flag.status === "waiting" ? t.flagWaiting : flag.status === "kept" ? t.flagKept : t.flagChanged}</span></p>
          )}
          {flag?.note && <p className="muted">{flag.note}</p>}
          {flag?.comment && <p>{t.teacherComment}: {flag.comment}</p>}
          {flagError && <p role="alert" className="alert warning">{t.flagRefused}</p>}
          {result.aiMarked && !result.awaiting && !flag && (
            <form action={`/api/exercises/${exercise.id}/flag`} method="post" className="form">
              <label className="field">{t.flagNote}<textarea name="note" maxLength={1000} /></label>
              <div className="actions"><button type="submit" className="btn ghost">{t.flagMark}</button></div>
            </form>
          )}
          <p className="muted">{t.answersNotShown}</p>
        </section>
      )}
      <form action={`/api/exercises/${exercise.id}/attempts`} method="post" className="form panel" aria-label={exercise.title}>
        {exercise.type === "visualization" ? (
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
            {choose && <p role="alert" className="alert warning">{t.answerEverything}</p>}
          </>
                ) : exercise.type === "simulation" ? (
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
            {choose && <p role="alert" className="alert warning">{t.answerEverything}</p>}
          </>
        ) : short ? (
          <>
            <h2>{exercise.prompt}</h2>
            <label className="field">{t.yourAnswer}<textarea name="answer" defaultValue={typed} required /></label>
            {rephrase && <div role="alert" className="alert warning"><div><strong>{t.rephraseTitle}</strong><p>{t.rephraseNote}</p></div></div>}
            {choose && <p role="alert" className="alert warning">{t.writeAnAnswer}</p>}
          </>
        ) : (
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
        {choose && <p role="alert" className="alert warning">{t.chooseAnAnswer}</p>}
          </>
        )}
        <label className="field">{t.explainReasoning}<textarea name="reasoning" /></label>
        <p className="muted">{t.reasoningKept}</p>
        <div className="actions">
          <button type="submit" className="btn primary">{result ? t.tryAgain : t.checkAnswer}</button>
          <Link href="/progress" className="btn ghost">{t.seeProgress}</Link>
          <Link href={`/catalog/${subject.id}`} className="btn ghost">{t.backToSubject}</Link>
        </div>
      </form>
    </Shell>
  );
}
