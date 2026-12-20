import Link from "next/link";
import { notFound } from "next/navigation";
import { Shell } from "./Shell";
import { requireRole } from "./access";
import { labels } from "../i18n/server";
import { app } from "../app-context";
import { catalog } from "../catalog";
import { lessons as lessonStore } from "../lessons";
import { BUILT_TYPES, EXERCISE_TYPES, QUESTIONS, TYPE_LABEL_KEY, areaInput, exercises, type Exercise, type ExerciseError, type ExerciseType } from "../exercises";
import { cookies } from "next/headers";
import { library } from "../app-context";
import { CHOICE_SLOTS, QUESTION_SLOTS, STEP_SLOTS, formFields, type Fields } from "../exercise-kinds";
import { STARTER } from "../simulation-assistant";
import { LabelSpots } from "./LabelSpots";
import { VisualizationSettings } from "./VisualizationSettings";
import { TypeSwitch } from "./TypeSwitch";
import { QuestionBox, type QuestionSlot } from "./QuestionBox";

const SLOTS = 4;
type Typed = {
  modelAnswer?: string; title: string; type: ExerciseType; instructions: string; prompt: string; points: string; correct: string; correctFeedback: string; incorrectFeedback: string; options: string[]; typeFields?: Fields;
  visualization: string; rotate: string; area: string[]; questions: QuestionSlot[];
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
  const area = (typed ? areaInput(typed.area ?? []) : saved?.area) ?? null;
  // A 3D model turns for Students unless the Teacher says otherwise.
  const rotate = typed ? typed.rotate === "on" : saved?.visualization_id ? saved.rotate : true;
  const questions: QuestionSlot[] = Array.from({ length: QUESTIONS }, (_, i) => {
    if (typed) return typed.questions[i] ?? { text: "", format: "true-false", truth: "", options: [], correct: "" };
    const q = saved?.questions?.[i];
    return q
      ? { text: q.text, format: q.format, truth: q.format === "true-false" ? String(q.truth) : "", options: q.options.map((o) => o.text), correct: String(q.options.findIndex((o) => o.correct)) }
      : { text: "", format: "true-false", truth: "", options: [], correct: "" };
  });
  const lib = await library();
  const vizId = typed ? typed.visualization : saved?.visualization_id ?? "";
  const choices = await Promise.all((await lib.library()).map(async (v) => ({ id: v.id, title: v.title, kind: v.kind, url: (await lib.link(v.id)).url })));
  const chosenType = typed?.type ?? saved?.type ?? "multiple-choice";
  // The type's own fields: what the Teacher typed when a save was refused, else what is saved.
  const f: Fields = typed?.typeFields ?? formFields(saved?.settings ?? {});
  const fv = (name: string, i = 0) => f[name]?.[i] ?? "";
  const images = await Promise.all((await lib.library()).filter((v) => v.kind === "image").map(async (v) => ({ id: v.id, title: v.title, url: (await lib.link(v.id)).url })));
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
        <section className="panel form" data-for="quick-check">
          <h2>{t.typeSettings}: {t.typeQuickCheck}</h2>
          <p className="muted">{t.quickHint}</p>
          {Array.from({ length: QUESTION_SLOTS }, (_, i) => (
            <div key={i} className="q-card">
              <div className="two">
                <label className="field">{t.questionN} {i + 1}<input name="qText" defaultValue={fv("qText", i)} /></label>
                <label className="field">{t.questionFormat} {i + 1}
                  <select name="qFormat" defaultValue={fv("qFormat", i) || "true-false"}>
                    <option value="true-false">{t.formatTrueFalse}</option>
                    <option value="choice">{t.formatChoice}</option>
                  </select>
                </label>
              </div>
              <fieldset className="choices"><legend className="muted">{t.trueOrFalse}</legend>
                <label className="check"><input type="radio" name={`q${i}tf`} value="0" defaultChecked={fv(`q${i}tf`) === "0"} />{t.markRightAnswer} {i + 1}: {t.trueWord}</label>
                <label className="check"><input type="radio" name={`q${i}tf`} value="1" defaultChecked={fv(`q${i}tf`) === "1"} />{t.markRightAnswer} {i + 1}: {t.falseWord}</label>
              </fieldset>
              {Array.from({ length: CHOICE_SLOTS }, (_, j) => (
                <div key={j} className="option-row">
                  <label className="field">{t.choiceN} {String.fromCharCode(65 + j)} ({t.questionN} {i + 1})<input name={`q${i}choice`} defaultValue={fv(`q${i}choice`, j)} /></label>
                  <label className="check"><input type="radio" name={`q${i}correct`} value={j} defaultChecked={fv(`q${i}correct`) === String(j)} />{t.choiceCorrect} {i + 1}{String.fromCharCode(65 + j)}</label>
                </div>
              ))}
            </div>
          ))}
        </section>
        <section className="panel form" data-for="ordering">
          <h2>{t.typeSettings}: {t.typeOrdering}</h2>
          <p className="muted">{t.orderingHint}</p>
          {Array.from({ length: STEP_SLOTS }, (_, i) => (
            <label key={i} className="field">{t.stepN} {i + 1}<input name="step" defaultValue={fv("step", i)} /></label>
          ))}
        </section>
        <section className="panel form" data-for="label-diagram">
          <h2>{t.typeSettings}: {t.typeLabelDiagram}</h2>
          <p className="muted">{t.labelHint}</p>
          <LabelSpots
            images={images}
            vizId={fv("vizId")}
            labels={(f.labelText ?? []).map((text, i) => ({ text, x: fv("labelX", i), y: fv("labelY", i) }))}
            text={{ vizField: t.vizField, labelN: t.labelN, addLabel: t.addLabel, markSpotFor: t.markSpotFor, spotMarkedFor: t.spotMarkedFor, spotNotMarked: t.spotNotMarked, markingLabel: t.markingLabel, removeLabel: t.removeLabel, noImages: t.noImages }}
          />
        </section>
        <TypeSwitch />
        <section className="panel form" data-for="multiple-choice">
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
            initialRotate={rotate}
            labels={{
              visualization: t.visualizationField, choose: t.pickVisualization, videoNote: t.videoNote, none: t.emptyLibraryNote, rotate: t.rotateModel, surface: t.markingSurface,
              marked: t.areaMarked, notMarked: t.areaNotMarked, clear: t.clearArea, clicked: t.spotChosen, notClicked: t.spotNotChosen, modelHint: t.modelHint,
              point: t.markArea, startView: t.startViewNote,
            }}
          />
        </section>
        <section className="panel form" data-for-type="simulation" hidden={chosenType !== "simulation"}>
          <h2>{t.simSettingsHeading}</h2>
          <p className="muted">{t.simSettingsHint}</p>
          <p className="muted" role="status">
            {saved?.settings?.simulation && saved.settings.simulation.code !== STARTER.code ? `${t.simSavedWith}: ${saved.settings.simulation.adjustable.length}.` : t.simNotBuilt}
          </p>
          <div className="actions"><button type="submit" name="action" value="builder" className="btn primary">{t.openSimulationBuilder}</button></div>
        </section>
        <section className="panel form" data-for-type="visualization simulation" hidden={chosenType !== "visualization" && chosenType !== "simulation"}>
          <h3>{t.questionsBeside}</h3>
          <p className="muted">{t.questionsHint}</p>
          {questions.map((q, i) => (
            <QuestionBox
              key={i}
              n={i}
              q={q}
              labels={{
                questionN: t.questionN, questionText: t.questionText, formatField: t.formatField, formatTrueFalse: t.formatTrueFalse, formatPickOne: t.formatPickOne,
                rightIsTrue: t.rightIsTrue, rightIsFalse: t.rightIsFalse, choiceN: t.choiceN, choiceRight: t.choiceRight,
              }}
            />
          ))}
        </section>
        <section className="panel form" data-for="short-answer">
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
