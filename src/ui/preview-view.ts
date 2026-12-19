import "server-only";
import { app, library } from "../app-context";
import { lessons as lessonStore } from "../lessons";
import { exercises as exerciseStore } from "../exercises";
import { studentProgress } from "../progress";
import { previewHref } from "./preview";

/** One row of a Lesson's Exercises: where it leads, and in a Student's view how it went. */
export type LessonExerciseRow = { id: string; title: string; href: string; status?: { done: boolean; score?: number | null } };

/** What the Lesson page shows: the Student's reading and progress, or the Teacher's Preview with its working-copy Exercises and Visualizations. */
export async function lessonView(meId: string, preview: boolean, subjectId: string, lessonId: string) {
  const db = (await app()).db;
  const store = lessonStore(db);
  const opened = preview ? await store.preview(subjectId, lessonId) : await store.openForStudent(meId, subjectId, lessonId);
  if (!opened) return undefined;
  const { subject, lesson } = opened;
  const progress = preview ? undefined : (await studentProgress(db, meId)).find((p) => p.subject.id === subjectId)?.modules.flatMap((m) => m.lessons).find((l) => l.id === lessonId);
  const previewExercises = preview ? (await exerciseStore(db).byModule(subjectId)).get(lesson.module_id)?.filter((e) => e.lesson_id === lessonId) ?? [] : [];
  // Preview shows the working copy's placed Visualizations, a Draft's too; a Student sees those of Published Lessons only.
  const lib = await library();
  const embedded = await Promise.all((await (preview ? lib.placed(lesson.id) : lib.forLesson(lesson.id))).map(async (v) => ({ v, url: (await lib.link(v.id)).url })));
  const exercises: LessonExerciseRow[] = preview
    ? previewExercises.map((e) => ({ id: e.id, title: e.title, href: previewHref(`/catalog/${subjectId}/exercises/${e.id}`, true) }))
    : (progress?.exercises ?? []).map((e) => ({ id: e.id, title: e.title, href: `/catalog/${subjectId}/exercises/${e.id}`, status: { done: e.done, score: e.score } }));
  return { subject, lesson, progress, exercises, embedded };
}

/** What the Exercise page shows. In Preview the working copy is scored on the spot from the answer in the address, saved nowhere. */
export async function exerciseView(meId: string, preview: boolean, subjectId: string, exerciseId: string, sp: { choose?: string; choice?: string }) {
  const x = exerciseStore((await app()).db);
  let view, result, choose: boolean | string | undefined;
  if (preview) {
    const tried = await x.preview(exerciseId, sp.choice === undefined ? undefined : { choice: sp.choice });
    view = tried?.view;
    choose = tried?.result === "no-answer";
    result = tried?.result === "no-answer" ? undefined : tried?.result;
  } else {
    view = await x.forStudent(exerciseId);
    choose = sp.choose;
    result = view ? await x.latest(meId, exerciseId) : undefined;
  }
  if (!view || view.subject.id !== subjectId) return undefined;
  return {
    ...view,
    result,
    choose,
    /** Preview answers go back to the same page, scored there and saved nowhere; a Student's answers are posted as an Attempt. */
    form: preview ? { method: "get" as const, previewField: true } : { action: `/api/exercises/${exerciseId}/attempts`, method: "post" as const, previewField: false },
    /** The option the Teacher picked in Preview, shown again beside its score. */
    chosen: preview ? sp.choice : undefined,
    /** Reasoning is kept with a Student's Attempt; Preview keeps nothing, so it does not ask. */
    asksReasoning: !preview,
  };
}
