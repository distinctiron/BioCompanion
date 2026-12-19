import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import { app, library } from "@/app-context";
import { exercises } from "@/exercises";
import { PointingStage } from "@/ui/PointingStage";
import { VisualizationView } from "@/ui/VisualizationView";

/**
 * Exercise: a Published Exercise a Student answers. The page is given the question and the option
 * texts only; the result shows the score and which parts were right or wrong, never the answer.
 */
export default async function ExercisePage({ params, searchParams }: { params: Promise<{ id: string; exerciseId: string }>; searchParams: Promise<{ choose?: string }> }) {
  const me = await requireRole("Student");
  const { t } = await labels(me);
  const { id, exerciseId } = await params;
  const { choose } = await searchParams;
  const x = exercises((await app()).db);
  const view = await x.forStudent(exerciseId);
  if (!view || view.subject.id !== id) notFound();
  const { exercise, subject, module, lesson } = view;
  const result = await x.latest(me.id, exerciseId);
  const lib = await library();
  const viz = exercise.visualization ? await lib.get(exercise.visualization.id) : undefined;
  const vizUrl = viz ? (await lib.link(viz.id)).url : "";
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
            <h2>{t.scoreIs}: {result.score}%</h2>
            <span className="spacer" />
            <span className={`badge ${result.score === 100 ? "ok" : "warn"}`}>{result.score}%</span>
          </div>
          <ul className="rows" aria-label={t.yourResult}>
            {result.parts.map((p, i) => (
              <li key={i} className="row-item">
                <span>{p.label}</span>
                <span className="spacer" />
                <span className={`badge ${p.correct ? "ok" : "warn"}`}>{p.correct ? `✓ ${t.right}` : `✗ ${t.incorrect}`}</span>
              </li>
            ))}
          </ul>
          {result.feedback && <p>{result.feedback}</p>}
          {result.reasoning && <p className="muted">{t.yourReasoning}: {result.reasoning}</p>}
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
            {exercise.questions.map((q, i) => (
              <fieldset key={i} className="choices">
                <legend><h3>{t.questionN} {i + 1}: {q.text}</h3></legend>
                {q.format === "true-false" ? (
                  <>
                    <label className="check"><input type="radio" name={`answer${i}`} value="true" />{t.trueLabel}</label>
                    <label className="check"><input type="radio" name={`answer${i}`} value="false" />{t.falseLabel}</label>
                  </>
                ) : (
                  q.options.map((o, k) => <label key={k} className="check"><input type="radio" name={`answer${i}`} value={k} />{o}</label>)
                )}
              </fieldset>
            ))}
          </>
        ) : (
          <fieldset className="choices">
            <legend><h2>{exercise.prompt}</h2></legend>
            {exercise.options.map((o, i) => (
              <label key={i} className="check"><input type="radio" name="choice" value={i} />{o}</label>
            ))}
          </fieldset>
        )}
        {choose && <p role="alert" className="alert warning">{exercise.type === "visualization" ? t.answerEverything : t.chooseAnAnswer}</p>}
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
