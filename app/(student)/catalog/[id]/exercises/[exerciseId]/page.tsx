import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/ui/Shell";
import { studentOrPreview } from "@/ui/access";
import { labels } from "@/i18n/server";
import { exerciseView } from "@/ui/preview-view";
import { Crumbs, PreviewBanner, StatusBadge, activeNav, previewHref } from "@/ui/preview";
import { app, library } from "@/app-context";
import { LabelBoard } from "@/ui/LabelBoard";
import { cookies } from "next/headers";

/**
 * Exercise: a Published Exercise a Student answers. The page is given the question and the option
 * texts only; the result shows the score and which parts were right or wrong, never the answer.
 */
export default async function ExercisePage({ params, searchParams }: { params: Promise<{ id: string; exerciseId: string }>; searchParams: Promise<{ choose?: string; rephrase?: string; preview?: string; choice?: string }> }) {
  const sp = await searchParams;
  const { me, preview } = await studentOrPreview(sp.preview);
  const { t } = await labels(me);
  const { id, exerciseId } = await params;
  const view = await exerciseView(me.id, preview, id, exerciseId, sp);
  if (!view) notFound();
  const { exercise, subject, module, lesson, result, choose } = view;
  const { rephrase } = sp;
  const lib = await library();
  const picture = exercise.visualizationId ? await lib.get(exercise.visualizationId) : undefined;
  const pictureUrl = picture?.kind === "image" ? (await lib.link(picture.id)).url : undefined;
  const short = exercise.type === "short-answer";
  // A blocked answer is not stored: what was typed comes back, for a minute, in a cookie of the browser.
  const typed = short && rephrase ? decodeURIComponent((await cookies()).get("answer-draft")?.value ?? "") : "";
  return (
    <Shell person={me} active={activeNav(preview)}>
      <Crumbs preview={preview} subject={subject} t={t} trail={<>
        {lesson && <> <span className="muted">/ </span><Link href={previewHref(`/catalog/${subject.id}/lessons/${lesson.id}`, preview)} className="link">{lesson.title}</Link></>}
        <span className="muted"> / {exercise.title}</span></>} />
      <PreviewBanner preview={preview} t={t} />
      <div className="page-head">
        <h1>{t.exercise}: {exercise.title}</h1>
        <span className="spacer" />
        <StatusBadge preview={preview} done={!!result} pending={t.notStarted} t={t} />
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
          <p className="muted">{preview ? t.previewScoreNote : t.answersNotShown}</p>
        </section>
      )}
      <form action={preview ? undefined : `/api/exercises/${exercise.id}/attempts`} method={preview ? "get" : "post"} className="form panel" aria-label={exercise.title}>
        {preview && <input type="hidden" name="preview" value="1" />}
        {short ? (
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
              <label key={i} className="check"><input type="radio" name="choice" value={i} {...(preview && sp.choice === String(i) ? { defaultChecked: true } : {})} />{o}</label>
            ))}
          </fieldset>
        )}
        {exercise.type !== "multiple-choice" && <h2>{exercise.prompt}</h2>}
        {exercise.questions?.map((q, i) => (
          <fieldset key={i} className="choices">
            <legend><h3>{i + 1}. {q.text}</h3></legend>
            {(q.format === "true-false" ? [t.trueWord, t.falseWord] : q.choices).map((c, j) => (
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
        {!preview && <label className="field">{t.explainReasoning}<textarea name="reasoning" /></label>}
        {!preview && <p className="muted">{t.reasoningKept}</p>}
        <div className="actions">
          <button type="submit" className="btn primary">{result ? t.tryAgain : t.checkAnswer}</button>
          {preview ? <Link href={`/teacher/catalog/${subject.id}`} className="btn ghost">{t.backToEditor}</Link> : <>
            <Link href="/progress" className="btn ghost">{t.seeProgress}</Link>
            <Link href={`/catalog/${subject.id}`} className="btn ghost">{t.backToSubject}</Link></>}
        </div>
      </form>
    </Shell>
  );
}
