import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/ui/Shell";
import { studentOrPreview } from "@/ui/access";
import { labels } from "@/i18n/server";
import { app } from "@/app-context";
import { exercises } from "@/exercises";

/**
 * Exercise: a Published Exercise a Student answers. The page is given the question and the option
 * texts only; the result shows the score and which parts were right or wrong, never the answer.
 */
export default async function ExercisePage({ params, searchParams }: { params: Promise<{ id: string; exerciseId: string }>; searchParams: Promise<{ choose?: string; preview?: string; choice?: string }> }) {
  const sp = await searchParams;
  const { me, preview } = await studentOrPreview(sp.preview);
  const { t } = await labels(me);
  const { id, exerciseId } = await params;
  const x = exercises((await app()).db);
  // Preview: the working copy, scored on the spot from the answer in the address; nothing is saved.
  const tried = preview ? await x.preview(exerciseId, sp.choice === undefined ? undefined : { choice: sp.choice }) : undefined;
  const view = preview ? tried?.view : await x.forStudent(exerciseId);
  if (!view || view.subject.id !== id) notFound();
  const choose = preview ? tried?.result === "no-answer" : sp.choose;
  const { exercise, subject, module, lesson } = view;
  const result = preview ? (tried?.result === "no-answer" ? undefined : tried?.result) : await x.latest(me.id, exerciseId);
  return (
    <Shell person={me} active={preview ? "/teacher/catalog" : "/catalog"}>
      <nav aria-label={t.breadcrumb} className="crumbs">
        {preview ? <Link href={`/teacher/catalog/${subject.id}`} className="link">{t.backToEditor}</Link> : <><Link href="/catalog" className="link">{t.catalog}</Link> <span className="muted">/ </span>
        <Link href={`/catalog/${subject.id}`} className="link">{subject.title}</Link></>}
        {lesson && <> <span className="muted">/ </span><Link href={`/catalog/${subject.id}/lessons/${lesson.id}${preview ? "?preview=1" : ""}`} className="link">{lesson.title}</Link></>}
        <span className="muted"> / {exercise.title}</span>
      </nav>
      {preview && <p role="status" className="alert info">{t.previewBanner}</p>}
      <div className="page-head">
        <h1>{t.exercise}: {exercise.title}</h1>
        <span className="spacer" />
        {preview ? <span className="badge info">{t.preview}</span> : <span className={`badge ${result ? "ok" : "warn"}`}>{result ? t.done : t.notStarted}</span>}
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
          <p className="muted">{preview ? t.previewScoreNote : t.answersNotShown}</p>
        </section>
      )}
      <form action={preview ? undefined : `/api/exercises/${exercise.id}/attempts`} method={preview ? "get" : "post"} className="form panel" aria-label={exercise.title}>
        {preview && <input type="hidden" name="preview" value="1" />}
        <fieldset className="choices">
          <legend><h2>{exercise.prompt}</h2></legend>
          {exercise.options.map((o, i) => (
            <label key={i} className="check"><input type="radio" name="choice" value={i} {...(preview && sp.choice === String(i) ? { defaultChecked: true } : {})} />{o}</label>
          ))}
        </fieldset>
        {choose && <p role="alert" className="alert warning">{t.chooseAnAnswer}</p>}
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
