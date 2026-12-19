import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "./Shell";
import { requireRole } from "./access";
import { labels } from "../i18n/server";
import { app } from "../app-context";
import { catalog } from "../catalog";
import { lessons as lessonStore } from "../lessons";
import { BUILT_TYPES, EXERCISE_TYPES, exercises, type ExerciseType } from "../exercises";

const TYPE_LABEL: Record<ExerciseType, string> = {
  "quick-check": "Quick knowledge check",
  "multiple-choice": "Multiple choice",
  "label-diagram": "Label the diagram",
  "short-answer": "Short answer",
  ordering: "Ordering",
  visualization: "Visualization-based",
  simulation: "Simulation",
};
export const typeLabel = (t: ExerciseType) => TYPE_LABEL[t];
const SLOTS = 4;

/**
 * ExerciseEditor: the Teacher writes a multiple choice Exercise, ties it to a Module or one of
 * its Lessons (chosen when it is made), and publishes it. With an exercise id it edits that one.
 */
export async function ExerciseEditorPage(props: { subjectId: string; exerciseId?: string; moduleId?: string; lessonId?: string }) {
  const me = await requireRole("Teacher");
  const { t } = await labels(me);
  const db = (await app()).db;
  const subject = await catalog(db).subject(props.subjectId);
  if (!subject) notFound();
  const exercise = props.exerciseId ? await exercises(db).get(props.exerciseId) : undefined;
  if (props.exerciseId && !exercise) notFound();
  const modules = await catalog(db).modules(subject.id);
  const lessonsOf = await lessonStore(db).byModule(subject.id);
  const lessonId = exercise?.lesson_id ?? props.lessonId ?? "";
  const lessonRow = [...lessonsOf.values()].flat().find((l) => l.id === lessonId);
  const moduleId = exercise?.module_id ?? lessonRow?.module_id ?? props.moduleId ?? modules[0]?.id ?? "";
  if (exercise && exercise.module_id && !modules.some((m) => m.id === exercise.module_id)) notFound();
  const locked = !!exercise; // what it is tied to is chosen once, when it is made
  const options = exercise?.options ?? [];
  const markedIndex = options.findIndex((o) => o.correct);
  const published = exercise?.status === "published";
  const action = `/api/catalog/exercises/${exercise?.id ?? "new"}`;
  return (
    <Shell person={me} active="/teacher/catalog">
      <nav aria-label={t.breadcrumb} className="crumbs">
        <Link href="/teacher/catalog" className="link">{t.catalog}</Link> <span className="muted">/ </span>
        <Link href={`/teacher/catalog/${subject.id}`} className="link">{subject.title}</Link>
      </nav>
      <form action={action} method="post" className="form" aria-label={exercise ? t.editExercise : t.writeExercise}>
        <input type="hidden" name="subject" value={subject.id} />
        <div className="page-head">
          <h1>{exercise ? `${t.editExercise}: ${exercise.title}` : t.writeExercise}</h1>
          <span className="spacer" />
          {exercise && <span className={`badge ${published ? "ok" : "warn"}`}>{published ? t.published : t.draft}</span>}
          <Link href={`/teacher/catalog/${subject.id}`} className="btn ghost">{t.cancel}</Link>
          <button type="submit" name="action" value="save" className="btn ghost">{t.saveDraft}</button>
        </div>
        <section className="panel form">
          <h2>{t.exerciseDetails}</h2>
          <label className="field">{t.exerciseTitle}<input name="title" defaultValue={exercise?.title} placeholder="e.g. Quick check: organelle roles" required /></label>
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
          <label className="field">{t.instructions}<textarea name="instructions" defaultValue={exercise?.instructions} placeholder="Explain what the student should do" /></label>
        </section>
        <section className="panel form">
          <h2>{t.exerciseType}</h2>
          <label className="field">{t.exerciseTypeField}
            <select name="type" defaultValue={exercise?.type ?? "multiple-choice"}>
              {EXERCISE_TYPES.map((x) => (
                <option key={x} value={x} disabled={!BUILT_TYPES.includes(x)}>{TYPE_LABEL[x]}{BUILT_TYPES.includes(x) ? "" : ` (${t.typeNotBuilt})`}</option>
              ))}
            </select>
          </label>
        </section>
        <section className="panel form">
          <h2>{t.promptField}</h2>
          <label className="field">{t.promptField}<textarea name="prompt" defaultValue={exercise?.prompt} placeholder="Ask the student something specific" required /></label>
          <label className="field">{t.points}<input name="points" type="number" min={1} defaultValue={exercise?.points ?? 1} /></label>
        </section>
        <section className="panel form">
          <h2>{t.typeSettings}</h2>
          <p className="muted">{t.optionsHint}</p>
          {Array.from({ length: Math.max(SLOTS, options.length) }, (_, i) => (
            <div key={i} className="row">
              <label className="field grow">{t.optionN} {String.fromCharCode(65 + i)}<input name="option" defaultValue={options[i]?.text} placeholder="Enter a possible answer" /></label>
              <label className="check"><input type="radio" name="correct" value={i} defaultChecked={i === markedIndex} />{t.markCorrect} {String.fromCharCode(65 + i)}</label>
            </div>
          ))}
        </section>
        <section className="panel form">
          <h2>{t.feedback}</h2>
          <label className="field">{t.correctFeedback}<textarea name="correctFeedback" defaultValue={exercise?.correct_feedback} placeholder={t.correctFeedbackHint} /></label>
          <label className="field">{t.incorrectFeedback}<textarea name="incorrectFeedback" defaultValue={exercise?.incorrect_feedback} placeholder={t.incorrectFeedbackHint} /></label>
        </section>
        <section className="panel form">
          <h2>{t.publishing}</h2>
          {lessonId ? <p className="muted">{t.publishesWithLesson}</p> : null}
          <div className="actions">
            {!lessonId && !published && <button type="submit" name="action" value="publish" className="btn primary">{t.publishExercise}</button>}
            {exercise && published && <button type="submit" name="action" value="unpublish" formNoValidate className="btn ghost">{t.unpublishExercise}</button>}
            {exercise && <button type="submit" name="action" value="delete" formNoValidate className="btn ghost">{t.deleteExercise}</button>}
          </div>
        </section>
      </form>
    </Shell>
  );
}
