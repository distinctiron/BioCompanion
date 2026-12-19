import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "./Shell";
import { requireRole } from "./access";
import { labels } from "../i18n/server";
import { app } from "../app-context";
import { catalog } from "../catalog";
import { lessons as lessonStore } from "../lessons";
import { BUILT_TYPES, EXERCISE_TYPES, TYPE_LABEL_KEY, exercises, type Exercise, type ExerciseError } from "../exercises";
import { cookies } from "next/headers";

const SLOTS = 4;
type Typed = { modelAnswer: string; type: string; title: string; instructions: string; prompt: string; points: string; correct: string; correctFeedback: string; incorrectFeedback: string; options: string[] };
async function typedValues(): Promise<Typed | undefined> {
  const raw = (await cookies()).get("exercise-draft")?.value;
  try {
    return raw ? (JSON.parse(decodeURIComponent(raw)) as Typed) : undefined;
  } catch {
    return undefined;
  }
}

/**
 * ExerciseEditor: the Teacher writes a multiple choice Exercise, ties it to a Module or one of
 * its Lessons (chosen when it is made), and publishes it. With an exercise id it edits that one:
 * a save to a Published Exercise is a draft that Students get when it is published again.
 */
export async function ExerciseEditorPage(props: { subjectId: string; exerciseId?: string; moduleId?: string; lessonId?: string; error?: string }) {
  const me = await requireRole("Teacher");
  const { t } = await labels(me);
  const db = (await app()).db;
  const subject = await catalog(db).subject(props.subjectId);
  if (!subject) notFound();
  const saved = props.exerciseId ? await exercises(db).get(props.exerciseId) : undefined;
  if (props.exerciseId && !saved) notFound();
  // A refused save comes back here with the reason and what the Teacher typed (kept for a minute).
  const error = props.error && props.error in t ? (props.error as ExerciseError) : undefined;
  const typed = error ? await typedValues() : undefined;
  const exercise: Exercise | undefined = saved && typed
    ? { ...saved, title: typed.title, instructions: typed.instructions, prompt: typed.prompt, points: Number(typed.points) || 1, model_answer: typed.modelAnswer ?? "", correct_feedback: typed.correctFeedback, incorrect_feedback: typed.incorrectFeedback, options: typed.options.map((text, i) => ({ text, correct: typed.correct === String(i) })) }
    : saved;
  const fresh = !saved && typed ? typed : undefined;
  const modules = await catalog(db).modules(subject.id);
  const lessonsOf = await lessonStore(db).byModule(subject.id);
  const lessonId = saved?.lesson_id ?? props.lessonId ?? "";
  const lessonRow = [...lessonsOf.values()].flat().find((l) => l.id === lessonId);
  const moduleId = saved?.module_id ?? lessonRow?.module_id ?? props.moduleId ?? modules[0]?.id ?? "";
  if (saved && !modules.some((m) => m.id === saved.module_id)) notFound();
  const locked = !!saved; // what it is tied to is chosen once, when it is made
  const options = exercise?.options ?? fresh?.options.map((text, i) => ({ text, correct: fresh.correct === String(i) })) ?? [];
  const markedIndex = options.findIndex((o) => o.correct);
  const published = saved?.status === "published";
  const action = `/api/catalog/exercises/${saved?.id ?? "new"}`;
  return (
    <Shell person={me} active="/teacher/catalog">
      <nav aria-label={t.breadcrumb} className="crumbs">
        <Link href="/teacher/catalog" className="link">{t.catalog}</Link> <span className="muted">/ </span>
        <Link href={`/teacher/catalog/${subject.id}`} className="link">{subject.title}</Link>
      </nav>
      <form action={action} method="post" className="form" aria-label={saved ? t.editExercise : t.writeExercise}>
        <input type="hidden" name="subject" value={subject.id} />
        <div className="page-head editor">
          <h1>{saved ? `${t.editExercise}: ${saved.title}` : t.writeExercise}</h1>
          <div className="head-actions">
            {saved && <span className={`badge ${published ? "ok" : "warn"}`}>{published ? t.published : t.draft}</span>}
            {saved?.changed && <span className="badge warn">{t.unpublishedChanges}</span>}
            <Link href={`/teacher/catalog/${subject.id}`} className="btn ghost">{t.cancel}</Link>
            <button type="submit" name="action" value="save" className="btn ghost">{t.saveDraft}</button>
          </div>
        </div>
        {error && (
          <div className="alert error" role="alert">
            <div><strong>{t.exerciseNotSaved}</strong><p>{t[error]}</p></div>
            <button type="submit" name="action" value="save" className="btn primary small">{t.tryAgain}</button>
          </div>
        )}
        <div className="editor-cols" data-type={saved?.type ?? fresh?.type ?? "multiple-choice"}>
        <div className="editor-main">
        <section className="panel form">
          <h2>{t.exerciseDetails}</h2>
          <label className="field">{t.exerciseTitle}<input id="exercise-title" name="title" defaultValue={exercise?.title ?? fresh?.title} placeholder={t.titlePlaceholder} required /></label>
          <div className="two">
            <label className="field">{t.subjectField}<select disabled><option>{subject.title}</option></select></label>
            <label className="field">{t.moduleField}
              <select name="module" defaultValue={moduleId} disabled={locked}>
                {modules.map((m, i) => <option key={m.id} value={m.id}>{t.module} {i + 1}: {m.name}</option>)}
              </select>
            </label>
          </div>
          <label className="field">{t.lessonField}
            <select name="lesson" defaultValue={lessonId} disabled={locked}>
              <option value="">{t.wholeModule}</option>
              {modules.flatMap((m, i) => (lessonsOf.get(m.id) ?? []).map((l) => <option key={l.id} value={l.id}>{t.module} {i + 1}: {m.name} · {l.title}</option>))}
            </select>
          </label>
          <label className="field">{t.instructions}<textarea name="instructions" defaultValue={exercise?.instructions ?? fresh?.instructions} placeholder={t.instructionsPlaceholder} /></label>
        </section>
        <section className="panel form">
          <h2>{t.exerciseType}</h2>
          <label className="field">{t.exerciseTypeField}
            <select name="type" defaultValue={saved?.type ?? fresh?.type ?? "multiple-choice"}>
              {EXERCISE_TYPES.map((x) => (
                <option key={x} value={x} disabled={!BUILT_TYPES.includes(x)}>{t[TYPE_LABEL_KEY[x]]}{BUILT_TYPES.includes(x) ? "" : ` (${t.typeNotBuilt})`}</option>
              ))}
            </select>
          </label>
        </section>
        <section className="panel form">
          <h2>{t.questionOrTask}</h2>
          <label className="field">{t.promptField}<textarea name="prompt" defaultValue={exercise?.prompt ?? fresh?.prompt} placeholder={t.promptPlaceholder} required /></label>
          <label className="field">{t.points}<input name="points" type="number" min={1} defaultValue={exercise?.points ?? fresh?.points ?? 1} /></label>
        </section>
        <section className="panel form type-multiple-choice">
          <h2>{t.typeSettings}</h2>
          <p className="muted">{t.optionsHint}</p>
          {Array.from({ length: Math.max(SLOTS, options.length) }, (_, i) => (
            <div key={i} className="option-row">
              <label className="field">{t.optionN} {String.fromCharCode(65 + i)}<input name="option" defaultValue={options[i]?.text} placeholder={t.optionPlaceholder} /></label>
              <label className="check"><input type="radio" name="correct" value={i} defaultChecked={i === markedIndex} />{t.markCorrect} {String.fromCharCode(65 + i)}</label>
            </div>
          ))}
        </section>
        <section className="panel form type-short-answer">
          <h2>{t.modelAnswer}</h2>
          <label className="field">{t.modelAnswer}<textarea name="modelAnswer" defaultValue={exercise?.model_answer ?? fresh?.modelAnswer} placeholder={t.modelAnswerPlaceholder} /></label>
          <p className="muted">{t.modelAnswerHint}</p>
        </section>
        </div>
        <div className="editor-side">
        <section className="panel form">
          <h2>{t.feedback}</h2>
          <label className="field">{t.correctFeedback}<textarea name="correctFeedback" defaultValue={exercise?.correct_feedback ?? fresh?.correctFeedback} placeholder={t.correctFeedbackHint} /></label>
          <label className="field">{t.incorrectFeedback}<textarea name="incorrectFeedback" defaultValue={exercise?.incorrect_feedback ?? fresh?.incorrectFeedback} placeholder={t.incorrectFeedbackHint} /></label>
        </section>
        <section className="panel form">
          <h2>{t.publishing}</h2>
          {lessonId ? <p className="muted">{t.publishesWithLesson}</p> : null}
          {published && <p className="muted">{lessonId ? t.exerciseDraftNoteLesson : t.exerciseDraftNote}</p>}
          <div className="actions">
            {!lessonId && <button type="submit" name="action" value="publish" className="btn primary">{t.publishExercise}</button>}
            {saved && published && <button type="submit" name="action" value="unpublish" formNoValidate className="btn ghost">{t.unpublishExercise}</button>}
            {saved && <button type="submit" name="action" value="delete" formNoValidate className="btn ghost">{t.deleteExercise}</button>}
          </div>
        </section>
        </div>
        </div>
      </form>
    </Shell>
  );
}
