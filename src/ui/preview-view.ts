import "server-only";
import { app, library } from "../app-context";
import { lessons as lessonStore } from "../lessons";
import { exercises as exerciseStore, type AttemptResult, type StudentExercise } from "../exercises";
import { studentProgress } from "../progress";
import type { Labels } from "../i18n/labels";
import { previewHref } from "./preview";

/**
 * What the Lesson and Exercise pages show, for a Student or for the Teacher's Preview. The choice
 * between the two is made once, here, from `preview` (decided by `studentOrPreview`): each branch
 * gives the whole page frame (where the nav and breadcrumb lead, the banner, the badge, the links),
 * and the pages render it without asking again.
 */
type Link = { href: string; label: string };
export type PageFrame = {
  /** The Shell nav item lit up. */
  nav: string;
  /** The breadcrumb's links, before the page's own title. */
  crumbs: Link[];
  /** Preview's banner, or none. */
  banner?: string;
  /** The badge at the head of the page. */
  badge: { tone: "ok" | "warn" | "info"; text: string };
};

/** One row of a Lesson's Exercises: where it leads, and in a Student's view how it went. */
export type LessonExerciseRow = { id: string; title: string; href: string; status?: string; done?: boolean };

const editorOf = (subjectId: string, t: Labels): Link => ({ href: `/teacher/catalog/${subjectId}`, label: t.backToEditor });
const catalogOf = (subject: { id: string; title: string }, t: Labels): Link[] => [{ href: "/catalog", label: t.catalog }, { href: `/catalog/${subject.id}`, label: subject.title }];

export async function lessonView(meId: string, preview: boolean, subjectId: string, lessonId: string, t: Labels) {
  return preview ? previewLesson(subjectId, lessonId, t) : studentLesson(meId, subjectId, lessonId, t);
}

/** A Published Lesson as the Student reads it: opening it counts as opened; its Exercises with how each went. */
async function studentLesson(meId: string, subjectId: string, lessonId: string, t: Labels) {
  const db = (await app()).db;
  const opened = await lessonStore(db).openForStudent(meId, subjectId, lessonId);
  if (!opened) return undefined;
  const { subject, lesson } = opened;
  const progress = (await studentProgress(db, meId)).find((p) => p.subject.id === subjectId)?.modules.flatMap((m) => m.lessons).find((l) => l.id === lessonId);
  const lib = await library();
  const embedded = await Promise.all((await lib.forLesson(lesson.id)).map(async (v) => ({ v, url: (await lib.link(v.id)).url })));
  const exercises: LessonExerciseRow[] = (progress?.exercises ?? []).map((e) => ({
    id: e.id, title: e.title, href: `/catalog/${subjectId}/exercises/${e.id}`, done: e.done, status: e.done ? `${t.done} · ${e.score}%` : t.notStarted,
  }));
  const frame: PageFrame = { nav: "/catalog", crumbs: catalogOf({ id: subjectId, title: subject.title }, t), badge: progress?.done ? { tone: "ok", text: t.done } : { tone: "warn", text: t.inProgress } };
  return { ...frame, subject, lesson, exercises, embedded };
}

/** The Teacher's Preview of a Lesson, a Draft too: its working copy, its placed Visualizations and Exercises; nothing counted. */
async function previewLesson(subjectId: string, lessonId: string, t: Labels) {
  const db = (await app()).db;
  const opened = await lessonStore(db).preview(subjectId, lessonId);
  if (!opened) return undefined;
  const { subject, lesson } = opened;
  const lib = await library();
  const embedded = await Promise.all((await lib.placed(lesson.id)).map(async (v) => ({ v, url: (await lib.link(v.id)).url })));
  const exercises: LessonExerciseRow[] = ((await exerciseStore(db).byModule(subjectId)).get(lesson.module_id) ?? [])
    .filter((e) => e.lesson_id === lessonId)
    .map((e) => ({ id: e.id, title: e.title, href: previewHref(`/catalog/${subjectId}/exercises/${e.id}`, true) }));
  const frame: PageFrame = { nav: "/teacher/catalog", crumbs: [editorOf(subjectId, t)], banner: t.previewBanner, badge: { tone: "info", text: t.preview } };
  return { ...frame, subject, lesson, exercises, embedded };
}

/** How the Exercise page takes an answer: posted as a Student's Attempt, or tried in Preview and kept nowhere. */
export type AnswerForm = { kind: "attempt"; action: string } | { kind: "preview" };
export type ExercisePage = PageFrame & StudentExercise & {
  /** Where the Lesson in the breadcrumb leads. */
  lessonHref?: string;
  /** The Student's latest Attempt; Preview's results come back from its form instead. */
  result?: AttemptResult;
  form: AnswerForm;
  /** The note under a result. */
  note: string;
  /** The links beside the submit button. */
  links: Link[];
  /** Reasoning is kept with a Student's Attempt; Preview keeps nothing, so it does not ask. */
  asksReasoning: boolean;
};

export async function exerciseView(meId: string, preview: boolean, subjectId: string, exerciseId: string, t: Labels): Promise<ExercisePage | undefined> {
  return preview ? previewExercise(subjectId, exerciseId, t) : studentExercise(meId, subjectId, exerciseId, t);
}

/** A Published Exercise as a Student answers it, with their latest Attempt. */
async function studentExercise(meId: string, subjectId: string, exerciseId: string, t: Labels): Promise<ExercisePage | undefined> {
  const x = exerciseStore((await app()).db);
  const view = await x.forStudent(exerciseId);
  if (!view || view.subject.id !== subjectId) return undefined;
  const result = await x.latest(meId, exerciseId);
  return {
    ...view,
    nav: "/catalog",
    crumbs: catalogOf(view.subject, t),
    badge: result ? { tone: "ok", text: t.done } : { tone: "warn", text: t.notStarted },
    lessonHref: view.lesson ? `/catalog/${subjectId}/lessons/${view.lesson.id}` : undefined,
    result,
    form: { kind: "attempt", action: `/api/exercises/${exerciseId}/attempts` },
    note: t.answersNotShown,
    links: [{ href: "/progress", label: t.seeProgress }, { href: `/catalog/${subjectId}`, label: t.backToSubject }],
    asksReasoning: true,
  };
}

/** The Teacher's Preview of an Exercise, a Draft too: its working copy; answers are scored by the Preview form and saved nowhere. */
async function previewExercise(subjectId: string, exerciseId: string, t: Labels): Promise<ExercisePage | undefined> {
  const tried = await exerciseStore((await app()).db).preview(exerciseId);
  if (!tried || tried.view.subject.id !== subjectId) return undefined;
  const { view } = tried;
  return {
    ...view,
    nav: "/teacher/catalog",
    crumbs: [editorOf(subjectId, t)],
    banner: t.previewBanner,
    badge: { tone: "info", text: t.preview },
    lessonHref: view.lesson ? previewHref(`/catalog/${subjectId}/lessons/${view.lesson.id}`, true) : undefined,
    form: { kind: "preview" },
    note: t.previewScoreNote,
    links: [editorOf(subjectId, t)],
    asksReasoning: false,
  };
}
