import type { Database } from "./db/database";
import { catalog } from "./catalog";
import { exercises, type ExerciseType, type LatestAttempt, type VisibleExercise, type Window } from "./exercises";
import { lessons } from "./lessons";
import { people } from "./people";

/** A figure is shown only once this many distinct Students have an Attempt on the item. */
export const MIN_STUDENTS = 5;
/** An item stands out as where the Class struggles only when its average Score is below this. */
export const STRUGGLING_BELOW = 70;

/** The Class's figures for one item, from each Student's latest Attempt. Percentages are whole numbers. */
export type Figures = { averageScore: number; shareRight: number; averageCompletion: number; averageRetries: number };
export type ExerciseRow = { id: string; title: string; type: ExerciseType; figures: Figures | null };
/**
 * A Lesson's figures over its Exercises (null when it has none, or while hidden), and `completion`:
 * the share of the Class that has done the Lesson (all its Exercises done; opened, when it has none).
 */
export type LessonRow = { id: string; title: string; figures: Figures | null; completion: number | null; exercises: ExerciseRow[] };
/** How far along the Class is in a Module: the share of its Exercises each Student has done, null while hidden. */
export type ModuleRow = { id: string; name: string; completion: number | null };
export type SubjectRow = {
  id: string;
  title: string;
  figures: Figures | null;
  lessons: LessonRow[];
  moduleExercises: ExerciseRow[];
  modules: ModuleRow[];
  /** Class-wide share of Lessons done and of Exercises done; null while hidden. */
  lessonsCompleted: number | null;
  exercisesCompleted: number | null;
};
export type Struggling = { id: string; title: string; subject: string; module: string; averageScore: number; averageRetries: number };
export type Weakest = { id: string; title: string; subject: string; averageScore: number };
/** The four class-wide tiles; each is null while fewer than MIN_STUDENTS Students have tried anything. */
export type Totals = { averageScore: number | null; overallCompletion: number | null; lessonsCompleted: number | null; exercisesCompleted: number | null };
export type ClassProgress = {
  totals: Totals;
  /** The class average Score now less the one in the period before (percentage points); null when either is hidden. */
  scoreChange: number | null;
  /** Overall completion over the last TREND_POINTS periods, oldest first, ending with now; null where hidden. */
  completionTrend: (number | null)[];
  subjects: SubjectRow[];
  struggling: Struggling[];
  weakest: Weakest[];
};

/** How many of the lowest-scoring Exercises (and Lessons) stand out as where the Class struggles. */
const STRUGGLING_SHOWN = 5;
const WEAKEST_SHOWN = 3;
const TREND_POINTS = 6;

/** The period the Teacher narrows Class progress to: the last 7 days, the last 30 days, or every Attempt. */
export const PERIODS = ["week", "month", "all"] as const;
export type Period = (typeof PERIODS)[number];
const DAYS: Record<Period, number | null> = { week: 7, month: 30, all: null };
const DAY_MS = 86_400_000;

/**
 * The window `back` periods ago: for This week and This month the 7 or 30 days before then; for
 * All time everything up to `back` times 30 days ago (so "the period before" All time is a month ago).
 */
function windowOf(period: Period, back: number, now: number): Window {
  const days = DAYS[period];
  const end = now - back * (days ?? 30) * DAY_MS;
  return { since: days === null ? undefined : new Date(end - days * DAY_MS), until: back ? new Date(end) : undefined };
}

const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const share = (part: number, whole: number) => Math.round((100 * part) / whole);

/** What the Students did in one window: each one's latest Attempts and the Lessons they opened. Ids count, never leave. */
function tally(latest: LatestAttempt[], opens: { lesson_id: string; person_id: string }[], classSize: number) {
  const byExercise = new Map<string, LatestAttempt[]>();
  for (const r of latest) byExercise.set(r.exercise_id, [...(byExercise.get(r.exercise_id) ?? []), r]);
  const openedBy = new Map<string, Set<string>>();
  for (const o of opens) openedBy.set(o.lesson_id, (openedBy.get(o.lesson_id) ?? new Set()).add(o.person_id));
  const who = (exerciseId: string) => new Set((byExercise.get(exerciseId) ?? []).map((r) => r.person_id));

  return {
    /** The figures over some Exercises; null while fewer than MIN_STUDENTS distinct Students have tried any of them. */
    figures(ids: string[]): Figures | null {
      const rows = ids.flatMap((id) => byExercise.get(id) ?? []);
      if (!ids.length || classSize === 0 || new Set(rows.map((r) => r.person_id)).size < MIN_STUDENTS) return null;
      // Completion: the share of the item's Exercises each Student in the Class has done, averaged over the Class.
      return {
        averageScore: Math.round(mean(rows.map((r) => r.score))),
        shareRight: share(rows.filter((r) => r.score === 100).length, rows.length),
        averageCompletion: share(rows.length, ids.length * classSize),
        averageRetries: Math.round(10 * mean(rows.map((r) => r.attempts - 1))) / 10,
      };
    },
    /**
     * The share of these Lessons done across the Class: a Lesson is done when all its Exercises are
     * done, or, with none, once opened. Null while fewer than MIN_STUDENTS Students did anything in them.
     */
    lessonsDone(ls: { id: string; exerciseIds: string[] }[]): number | null {
      const involved = new Set<string>();
      let done = 0;
      for (const l of ls) {
        for (const p of openedBy.get(l.id) ?? []) involved.add(p);
        const sets = l.exerciseIds.map(who);
        for (const s of sets) for (const p of s) involved.add(p);
        if (!sets.length) done += openedBy.get(l.id)?.size ?? 0;
        else done += [...sets[0]].filter((p) => sets.every((s) => s.has(p))).length;
      }
      if (!ls.length || classSize === 0 || involved.size < MIN_STUDENTS) return null;
      return share(done, ls.length * classSize);
    },
  };
}
type Tally = ReturnType<typeof tally>;

/** The four tiles over every Lesson and Exercise in view. */
function totalsOf(t: Tally, everyExercise: string[], everyLesson: { id: string; exerciseIds: string[] }[]): Totals {
  const all = t.figures(everyExercise);
  const lessonShare = t.lessonsDone(everyLesson);
  // Overall completion: Lessons done and Exercises done, weighted by how many there are of each.
  const parts = [lessonShare === null ? null : [lessonShare, everyLesson.length], all ? [all.averageCompletion, everyExercise.length] : null].filter((x): x is number[] => x !== null);
  const weight = parts.reduce((a, [, n]) => a + n, 0);
  return {
    averageScore: all?.averageScore ?? null,
    overallCompletion: weight ? Math.round(parts.reduce((a, [v, n]) => a + v * n, 0) / weight) : null,
    lessonsCompleted: lessonShare,
    exercisesCompleted: all?.averageCompletion ?? null,
  };
}

/**
 * What the Teacher sees of the Class: averages per Subject, Lesson and Exercise, never per Student.
 * Student ids are used here to count and are never returned. `subjectId` narrows it to one Subject;
 * `period` to the Attempts and Lesson opens made in it (All time when not given).
 */
export async function classProgress(db: Database, opts: { subjectId?: string; period?: Period } = {}): Promise<ClassProgress> {
  const period = opts.period ?? "all";
  const now = Date.now();
  const windows = Array.from({ length: TREND_POINTS }, (_, back) => windowOf(period, back, now));
  const [allSubjects, modules, visible, lessonList, classSize] = await Promise.all([
    catalog(db).published(),
    catalog(db).allModules(),
    exercises(db).visible(),
    lessons(db).publishedTitles(),
    people(db).studentCount(),
  ]);
  // windows[0] is the chosen period now; the others step back one period each, for the trend.
  const tallies = await Promise.all(
    windows.map(async (w) => {
      const [latest, opens] = await Promise.all([exercises(db).latestPerStudent(w), lessons(db).openedByStudents(w)]);
      return tally(latest, opens, classSize);
    }),
  );
  const t = tallies[0];
  const subjects = opts.subjectId ? allSubjects.filter((s) => s.id === opts.subjectId) : allSubjects;

  const exRow = (e: VisibleExercise): ExerciseRow => ({ id: e.id, title: e.title, type: e.type, figures: t.figures([e.id]) });
  const ids = (es: VisibleExercise[]) => es.map((e) => e.id);

  const out: SubjectRow[] = [];
  const struggling: Struggling[] = [];
  const weakest: Weakest[] = [];
  const everyExercise: string[] = [];
  const everyLesson: { id: string; exerciseIds: string[] }[] = [];
  for (const s of subjects) {
    const subjectModules = modules.filter((m) => m.subject_id === s.id);
    const moduleName = new Map(subjectModules.map((m) => [m.id, m.name]));
    const inSubject = visible.filter((e) => moduleName.has(e.module_id));
    const subjectLessons = lessonList
      .filter((l) => moduleName.has(l.module_id))
      .map((l) => ({ ...l, own: inSubject.filter((e) => e.lesson_id === l.id) }))
      .map((l) => ({ ...l, exerciseIds: ids(l.own) }));
    const lessonRows: LessonRow[] = subjectLessons.map((l) => ({
      id: l.id,
      title: l.title,
      figures: t.figures(l.exerciseIds),
      completion: t.lessonsDone([l]),
      exercises: l.own.map(exRow),
    }));
    for (const e of inSubject) {
      const f = t.figures([e.id]);
      if (f && f.averageScore < STRUGGLING_BELOW)
        struggling.push({ id: e.id, title: e.title, subject: s.title, module: moduleName.get(e.module_id) ?? "", averageScore: f.averageScore, averageRetries: f.averageRetries });
    }
    for (const l of lessonRows)
      if (l.figures && l.figures.averageScore < STRUGGLING_BELOW) weakest.push({ id: l.id, title: l.title, subject: s.title, averageScore: l.figures.averageScore });
    everyExercise.push(...ids(inSubject));
    everyLesson.push(...subjectLessons);
    const subjectFigures = t.figures(ids(inSubject));
    out.push({
      id: s.id,
      title: s.title,
      figures: subjectFigures,
      lessons: lessonRows,
      moduleExercises: inSubject.filter((e) => !e.lesson_id).map(exRow),
      modules: subjectModules.map((m) => ({ id: m.id, name: m.name, completion: t.figures(ids(inSubject.filter((e) => e.module_id === m.id)))?.averageCompletion ?? null })),
      lessonsCompleted: t.lessonsDone(subjectLessons),
      exercisesCompleted: subjectFigures?.averageCompletion ?? null,
    });
  }
  struggling.sort((a, b) => a.averageScore - b.averageScore || b.averageRetries - a.averageRetries);
  weakest.sort((a, b) => a.averageScore - b.averageScore);

  const history = tallies.map((x) => totalsOf(x, everyExercise, everyLesson));
  const [current, before] = history;
  return {
    totals: current,
    scoreChange: current.averageScore === null || before.averageScore === null ? null : current.averageScore - before.averageScore,
    completionTrend: history.map((h) => h.overallCompletion).reverse(),
    subjects: out,
    struggling: struggling.slice(0, STRUGGLING_SHOWN),
    weakest: weakest.slice(0, WEAKEST_SHOWN),
  };
}
