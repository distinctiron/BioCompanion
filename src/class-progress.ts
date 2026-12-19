import type { Database } from "./db/database";
import { catalog } from "./catalog";
import { exercises, type ExerciseType, type LatestAttempt } from "./exercises";
import { lessons } from "./lessons";
import { people } from "./people";

/** A figure is shown only once this many distinct Students have an Attempt on the item. */
export const MIN_STUDENTS = 5;

/** The Class's figures for one item, from each Student's latest Attempt. Percentages are whole numbers. */
export type Figures = { averageScore: number; shareRight: number; averageCompletion: number; averageRetries: number };
export type ExerciseRow = { id: string; title: string; type: ExerciseType; figures: Figures | null };
export type LessonRow = { id: string; title: string; figures: Figures | null; exercises: ExerciseRow[] };
/** How far along the Class is in a Module: the share of its Exercises each Student has done, null while hidden. */
export type ModuleRow = { id: string; name: string; completion: number | null };
export type SubjectRow = {
  id: string;
  title: string;
  figures: Figures | null;
  lessons: LessonRow[];
  moduleExercises: ExerciseRow[];
  modules: ModuleRow[];
  /** Class-wide share of Lessons opened and of Exercises done; null while hidden. */
  lessonsCompleted: number | null;
  exercisesCompleted: number | null;
};
export type Struggling = { id: string; title: string; subject: string; module: string; averageScore: number; averageRetries: number };
export type Weakest = { id: string; title: string; subject: string; averageScore: number };
/** The four class-wide tiles; each is null while fewer than MIN_STUDENTS Students have tried anything. */
export type Totals = { averageScore: number | null; overallCompletion: number | null; lessonsCompleted: number | null; exercisesCompleted: number | null };
export type ClassProgress = { totals: Totals; subjects: SubjectRow[]; struggling: Struggling[]; weakest: Weakest[] };

/** How many of the lowest-scoring Exercises (and Lessons) stand out as where the Class struggles. */
const STRUGGLING_SHOWN = 5;
const WEAKEST_SHOWN = 3;

/** The period the Teacher narrows Class progress to: the last 7 days, the last 30 days, or every Attempt. */
export const PERIODS = ["week", "month", "all"] as const;
export type Period = (typeof PERIODS)[number];
const DAYS: Record<Period, number | null> = { week: 7, month: 30, all: null };
const sinceOf = (period: Period = "all") => (DAYS[period] === null ? undefined : new Date(Date.now() - DAYS[period]! * 86_400_000));

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/**
 * What the Teacher sees of the Class: averages per Subject, Lesson and Exercise, never per Student.
 * Student ids are used here to count and are never returned. `subjectId` narrows it to one Subject;
 * `period` to the Attempts and Lesson opens made in it (All time when not given).
 */
export async function classProgress(db: Database, opts: { subjectId?: string; period?: Period } = {}): Promise<ClassProgress> {
  const [allSubjects, modules, visible, lessonList, opens, latest, classSize] = await Promise.all([
    catalog(db).published(),
    catalog(db).allModules(),
    exercises(db).visible(),
    lessons(db).publishedTitles(),
    lessons(db).openedByStudents(sinceOf(opts.period)),
    exercises(db).latestPerStudent(sinceOf(opts.period)),
    people(db).studentCount(),
  ]);
  const subjects = opts.subjectId ? allSubjects.filter((s) => s.id === opts.subjectId) : allSubjects;

  const byExercise = new Map<string, LatestAttempt[]>();
  for (const r of latest) byExercise.set(r.exercise_id, [...(byExercise.get(r.exercise_id) ?? []), r]);
  const opensByLesson = new Map<string, Set<string>>();
  for (const o of opens) opensByLesson.set(o.lesson_id, (opensByLesson.get(o.lesson_id) ?? new Set()).add(o.person_id));

  /** The figures over a set of Exercises; null while fewer than MIN_STUDENTS distinct Students have tried any of them. */
  const figuresOf = (ids: Set<string>): Figures | null => {
    const rows = [...ids].flatMap((id) => byExercise.get(id) ?? []);
    if (new Set(rows.map((r) => r.person_id)).size < MIN_STUDENTS || classSize === 0) return null;
    // Completion: the share of the item's Exercises each Student in the Class has done, averaged over the Class.
    return {
      averageScore: Math.round(mean(rows.map((r) => r.score))),
      shareRight: Math.round((100 * rows.filter((r) => r.score === 100).length) / rows.length),
      averageCompletion: Math.round((100 * rows.length) / (ids.size * classSize)),
      averageRetries: Math.round(10 * mean(rows.map((r) => Number(r.attempts) - 1))) / 10,
    };
  };
  /** The share of Lessons opened across the Class; null while fewer than MIN_STUDENTS Students opened any. */
  const lessonsOpened = (ids: string[]): number | null => {
    const who = ids.flatMap((id) => [...(opensByLesson.get(id) ?? [])]);
    if (!ids.length || classSize === 0 || new Set(who).size < MIN_STUDENTS) return null;
    return Math.round((100 * who.length) / (ids.length * classSize));
  };
  const exRow = (e: (typeof visible)[number]): ExerciseRow => ({ id: e.id, title: e.title, type: e.type, figures: figuresOf(new Set([e.id])) });

  const out: SubjectRow[] = [];
  const struggling: Struggling[] = [];
  const weakest: Weakest[] = [];
  const everyExercise: string[] = [];
  const everyLesson: string[] = [];
  for (const s of subjects) {
    const subjectModules = modules.filter((m) => m.subject_id === s.id);
    const moduleIds = new Set(subjectModules.map((m) => m.id));
    const moduleName = new Map(subjectModules.map((m) => [m.id, m.name]));
    const inSubject = visible.filter((e) => moduleIds.has(e.module_id));
    const subjectLessons = lessonList.filter((l) => moduleIds.has(l.module_id));
    const lessonRows: LessonRow[] = subjectLessons
      .map((l) => ({ ...l, own: inSubject.filter((e) => e.lesson_id === l.id) }))
      .filter((l) => l.own.length)
      .map((l) => ({ id: l.id, title: l.title, figures: figuresOf(new Set(l.own.map((e) => e.id))), exercises: l.own.map(exRow) }));
    const moduleExercises = inSubject.filter((e) => !e.lesson_id).map(exRow);
    for (const e of [...lessonRows.flatMap((l) => l.exercises), ...moduleExercises]) {
      const module = moduleName.get(inSubject.find((x) => x.id === e.id)!.module_id) ?? "";
      if (e.figures) struggling.push({ id: e.id, title: e.title, subject: s.title, module, averageScore: e.figures.averageScore, averageRetries: e.figures.averageRetries });
    }
    for (const l of lessonRows) if (l.figures) weakest.push({ id: l.id, title: l.title, subject: s.title, averageScore: l.figures.averageScore });
    everyExercise.push(...inSubject.map((e) => e.id));
    everyLesson.push(...subjectLessons.map((l) => l.id));
    out.push({
      id: s.id,
      title: s.title,
      figures: inSubject.length ? figuresOf(new Set(inSubject.map((e) => e.id))) : null,
      lessons: lessonRows,
      moduleExercises,
      modules: subjectModules.map((m) => {
        const own = inSubject.filter((e) => e.module_id === m.id);
        return { id: m.id, name: m.name, completion: own.length ? (figuresOf(new Set(own.map((e) => e.id)))?.averageCompletion ?? null) : null };
      }),
      lessonsCompleted: lessonsOpened(subjectLessons.map((l) => l.id)),
      exercisesCompleted: inSubject.length ? (figuresOf(new Set(inSubject.map((e) => e.id)))?.averageCompletion ?? null) : null,
    });
  }
  struggling.sort((a, b) => a.averageScore - b.averageScore || b.averageRetries - a.averageRetries);
  weakest.sort((a, b) => a.averageScore - b.averageScore);

  const all = everyExercise.length ? figuresOf(new Set(everyExercise)) : null;
  // Overall completion: Lessons opened and Exercises done, over every Lesson and Exercise, across the Class.
  const lessonShare = lessonsOpened(everyLesson);
  const parts = [lessonShare === null ? null : [lessonShare, everyLesson.length], all ? [all.averageCompletion, everyExercise.length] : null].filter((x): x is number[] => x !== null);
  const weight = parts.reduce((a, [, n]) => a + n, 0);
  return {
    totals: {
      averageScore: all?.averageScore ?? null,
      overallCompletion: weight ? Math.round(parts.reduce((a, [v, n]) => a + v * n, 0) / weight) : null,
      lessonsCompleted: lessonShare,
      exercisesCompleted: all?.averageCompletion ?? null,
    },
    subjects: out,
    struggling: struggling.slice(0, STRUGGLING_SHOWN),
    weakest: weakest.slice(0, WEAKEST_SHOWN),
  };
}
