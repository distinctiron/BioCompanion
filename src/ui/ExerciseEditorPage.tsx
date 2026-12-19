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
import { library } from "../app-context";
import { VisualizationSettings } from "./VisualizationSettings";
import { TypeSwitch } from "./TypeSwitch";
import { checkExample } from "../check/example";

const SLOTS = 4;
const QUESTION_SLOTS = 3;
const CHOICE_SLOTS = 4;
/** A question as the form has it: what was typed or saved, in the fields the form posts. */
type QuestionSlot = { text: string; format: string; truth: string; options: string[]; correct: string };
type Typed = {
  title: string; type: string; instructions: string; prompt: string; points: string; correct: string; correctFeedback: string; incorrectFeedback: string; options: string[];
  visualization: string; area: string[]; questions: QuestionSlot[];
};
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
  const { db, settings } = await app();
  // In check mode the route's placeholders ("[id]", "[exerciseId]") stand for the seeded example.
  const { subjectId, exerciseId } = await checkExample(db, settings.checkMode, { subjectId: props.subjectId, exerciseId: props.exerciseId });
  const subject = await catalog(db).subject(subjectId);
  if (!subject) notFound();
  const saved = exerciseId ? await exercises(db).get(exerciseId) : undefined;
  if (exerciseId && !saved) notFound();
  // A refused save comes back here with the reason and what the Teacher typed (kept for a minute).
  const error = props.error && props.error in t ? (props.error as ExerciseError) : undefined;
  const typed = error ? await typedValues() : undefined;
  const exercise: Exercise | undefined = saved && typed
    ? { ...saved, title: typed.title, instructions: typed.instructions, prompt: typed.prompt, points: Number(typed.points) || 1, correct_feedback: typed.correctFeedback, incorrect_feedback: typed.incorrectFeedback, options: typed.options.map((text, i) => ({ text, correct: typed.correct === String(i) })) }
    : saved;
  const fresh = !saved && typed ? typed : undefined;
  const modules = await catalog(db).modules(subject.id);
  const lessonsOf = await lessonStore(db).byModule(subject.id);
  const lessonId = saved?.lesson_id ?? props.lessonId ?? "";
  const lessonRow = [...lessonsOf.values()].flat().find((l) => l.id === lessonId);
  const moduleId = saved?.module_id ?? lessonRow?.module_id ?? props.moduleId ?? modules[0]?.id ?? "";
  if (saved && !modules.some((m) => m.id === saved.module_id)) notFound();
  const locked = !!saved; // what it is tied to is chosen once, when it is made
  const savedArea = typed ? undefined : saved?.area;
  const area = typed
    ? typed.area.length === 4 && typed.area.every((v) => v !== "") ? { x: Number(typed.area[0]), y: Number(typed.area[1]), w: Number(typed.area[2]), h: Number(typed.area[3]) } : null
    : savedArea ?? null;
  const questions: QuestionSlot[] = Array.from({ length: QUESTION_SLOTS }, (_, i) => {
    if (typed) return typed.questions[i] ?? { text: "", format: "true-false", truth: "", options: [], correct: "" };
    const q = saved?.questions?.[i];
    return q
      ? { text: q.text, format: q.format, truth: q.format === "true-false" ? String(q.truth) : "", options: q.options.map((o) => o.text), correct: String(q.options.findIndex((o) => o.correct)) }
      : { text: "", format: "true-false", truth: "", options: [], correct: "" };
  });
  const chosenType = typed?.type || saved?.type || "multiple-choice";
  const vizId = typed ? typed.visualization : saved?.visualization_id ?? "";
  const lib = await library();
  const choices = await Promise.all((await lib.library()).map(async (v) => ({ id: v.id, title: v.title, kind: v.kind, url: (await lib.link(v.id)).url })));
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
        <div className="editor-cols">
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
            <select name="type" defaultValue={chosenType}>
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
        <TypeSwitch />
        <section className="panel form" data-for-type="multiple-choice" hidden={chosenType !== "multiple-choice"}>
          <h2>{t.typeSettings}</h2>
          <p className="muted">{t.optionsHint}</p>
          {Array.from({ length: Math.max(SLOTS, options.length) }, (_, i) => (
            <div key={i} className="option-row">
              <label className="field">{t.optionN} {String.fromCharCode(65 + i)}<input name="option" defaultValue={options[i]?.text} placeholder={t.optionPlaceholder} /></label>
              <label className="check"><input type="radio" name="correct" value={i} defaultChecked={i === markedIndex} />{t.markCorrect} {String.fromCharCode(65 + i)}</label>
            </div>
          ))}
        </section>
        <section className="panel form" data-for-type="visualization" hidden={chosenType !== "visualization"}>
          <h2>{t.vizSettings}</h2>
          <p className="muted">{t.vizSettingsHint}</p>
          <VisualizationSettings
            choices={choices}
            initial={vizId}
            initialArea={area}
            labels={{
              visualization: t.visualizationField, choose: t.pickVisualization, videoNote: t.videoNote, none: t.emptyLibraryNote, surface: t.markingSurface,
              marked: t.areaMarked, notMarked: t.areaNotMarked, clear: t.clearArea, clicked: t.spotChosen, notClicked: t.spotNotChosen, modelHint: t.modelHint,
            }}
          />
          <h3>{t.questionsBeside}</h3>
          <p className="muted">{t.questionsHint}</p>
          {questions.map((q, i) => (
            <fieldset key={i} className="question-box" aria-label={`${t.questionN} ${i + 1}`}>
              <legend>{t.questionN} {i + 1}</legend>
              <label className="field">{t.questionText}<input name={`q${i}text`} defaultValue={q.text} /></label>
              <label className="field">{t.formatField}
                <select name={`q${i}format`} defaultValue={q.format}>
                  <option value="true-false">{t.formatTrueFalse}</option>
                  <option value="choice">{t.formatPickOne}</option>
                </select>
              </label>
              <div className="radios">
                <label className="check"><input type="radio" name={`q${i}truth`} value="true" defaultChecked={q.truth === "true"} />{t.rightIsTrue}</label>
                <label className="check"><input type="radio" name={`q${i}truth`} value="false" defaultChecked={q.truth === "false"} />{t.rightIsFalse}</label>
              </div>
              {Array.from({ length: CHOICE_SLOTS }, (_, k) => (
                <div key={k} className="option-row">
                  <label className="field">{t.choiceN} {String.fromCharCode(65 + k)}<input name={`q${i}option`} defaultValue={q.options[k]} /></label>
                  <label className="check"><input type="radio" name={`q${i}correct`} value={k} defaultChecked={q.correct === String(k)} />{t.choiceRight} {String.fromCharCode(65 + k)}</label>
                </div>
              ))}
            </fieldset>
          ))}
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
