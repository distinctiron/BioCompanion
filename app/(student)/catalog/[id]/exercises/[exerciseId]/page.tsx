import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import { app } from "@/app-context";
import { exercises } from "@/exercises";
import { cookies } from "next/headers";

/**
 * Exercise: a Published Exercise a Student answers. The page is given the question and the option
 * texts only; the result shows the score and which parts were right or wrong, never the answer.
 */
export default async function ExercisePage({ params, searchParams }: { params: Promise<{ id: string; exerciseId: string }>; searchParams: Promise<{ choose?: string; rephrase?: string }> }) {
  const me = await requireRole("Student");
  const { t } = await labels(me);
  const { id, exerciseId } = await params;
  const { choose, rephrase } = await searchParams;
  const x = exercises((await app()).db);
  const view = await x.forStudent(exerciseId);
  if (!view || view.subject.id !== id) notFound();
  const { exercise, subject, module, lesson } = view;
  const result = await x.latest(me.id, exerciseId);
  const short = exercise.type === "short-answer";
  // A blocked answer is not stored: what was typed comes back, for a minute, in a cookie of the browser.
  const typed = short && rephrase ? decodeURIComponent((await cookies()).get("answer-draft")?.value ?? "") : "";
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
          <p className="muted">{t.answersNotShown}</p>
        </section>
      )}
      <form action={`/api/exercises/${exercise.id}/attempts`} method="post" className="form panel" aria-label={exercise.title}>
        {short ? (
          <>
            <h2>{exercise.prompt}</h2>
            <label className="field">{t.yourAnswer}<textarea name="answer" defaultValue={typed} required /></label>
            {rephrase && <div role="alert" className="alert warning"><div><strong>{t.rephraseTitle}</strong><p>{t.rephraseNote}</p></div></div>}
            {choose && <p role="alert" className="alert warning">{t.writeAnAnswer}</p>}
          </>
        ) : (
          <>
            <fieldset className="choices">
              <legend><h2>{exercise.prompt}</h2></legend>
              {exercise.options.map((o, i) => (
                <label key={i} className="check"><input type="radio" name="choice" value={i} />{o}</label>
              ))}
            </fieldset>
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
