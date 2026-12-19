import type { Database } from "./db/database";
import { catalog } from "./catalog";
import { exercises, type ExerciseType } from "./exercises";

/** A figure is shown only once this many distinct Students have an Attempt on the item. */
export const MIN_STUDENTS = 5;

/** The Class's figures for one item, from each Student's latest Attempt. Percentages are whole numbers. */
export type Figures = { averageScore: number; shareRight: number; averageCompletion: number; averageRetries: number };
export type ExerciseRow = { id: string; title: string; type: ExerciseType; figures: Figures | null };
export type LessonRow = { id: string; title: string; figures: Figures | null; exercises: ExerciseRow[] };
export type SubjectRow = { id: string; title: string; figures: Figures | null; lessons: LessonRow[]; moduleExercises: ExerciseRow[] };
export type Struggling = { id: string; title: string; subject: string; averageScore: number; averageRetries: number };
export type ClassProgress = { subjects: SubjectRow[]; struggling: Struggling[] };

/** How many of the lowest-scoring Exercises stand out as where the Class struggles. */
const STRUGGLING_SHOWN = 5;

type Latest = { exercise_id: string; person_id: string; score: number; attempts: string | number };

/**
 * What the Teacher sees of the Class: averages per Subject, Lesson and Exercise, never per Student.
 * Student ids are used here to count and are never returned.
 */
export async function classProgress(db: Database): Promise<ClassProgress> {
  const [subjects, modules, visible] = await Promise.all([catalog(db).published(), catalog(db).allModules(), exercises(db).visible()]);
  const lessonTitles = await db.query<{ id: string; title: string }>("SELECT id, published_title AS title FROM lessons WHERE status = 'published' ORDER BY position");
  const latest = await db.query<Latest>(
    `SELECT DISTINCT ON (a.person_id, a.exercise_id) a.exercise_id, a.person_id, a.score,
       (SELECT count(*) FROM attempts b WHERE b.person_id = a.person_id AND b.exercise_id = a.exercise_id) AS attempts
     FROM attempts a JOIN people p ON p.id = a.person_id AND p.role = 'Student'
     ORDER BY a.person_id, a.exercise_id, a.at DESC, a.id DESC`,
  );
  const classSize = Number((await db.query<{ n: string | number }>("SELECT count(*) AS n FROM people WHERE role = 'Student'"))[0].n);

  /** The figures over a set of Exercises; null while fewer than MIN_STUDENTS distinct Students have tried any of them. */
  const figuresOf = (ids: Set<string>): Figures | null => {
    const rows = latest.filter((r) => ids.has(r.exercise_id));
    const students = new Set(rows.map((r) => r.person_id));
    if (students.size < MIN_STUDENTS || classSize === 0) return null;
    const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
    // Completion: the share of the item's Exercises each Student in the Class has done, averaged over the Class.
    const completion = (100 * rows.length) / (ids.size * classSize);
    return {
      averageScore: Math.round(mean(rows.map((r) => r.score))),
      shareRight: Math.round((100 * rows.filter((r) => r.score === 100).length) / rows.length),
      averageCompletion: Math.round(completion),
      averageRetries: Math.round(10 * mean(rows.map((r) => Number(r.attempts) - 1))) / 10,
    };
  };
  const exRow = (e: (typeof visible)[number]): ExerciseRow => ({ id: e.id, title: e.title, type: e.type, figures: figuresOf(new Set([e.id])) });

  const out: SubjectRow[] = [];
  const struggling: Struggling[] = [];
  for (const s of subjects) {
    const moduleIds = new Set(modules.filter((m) => m.subject_id === s.id).map((m) => m.id));
    const inSubject = visible.filter((e) => moduleIds.has(e.module_id));
    const lessons: LessonRow[] = lessonTitles
      .map((l) => ({ ...l, own: inSubject.filter((e) => e.lesson_id === l.id) }))
      .filter((l) => l.own.length)
      .map((l) => ({ id: l.id, title: l.title, figures: figuresOf(new Set(l.own.map((e) => e.id))), exercises: l.own.map(exRow) }));
    const moduleExercises = inSubject.filter((e) => !e.lesson_id).map(exRow);
    for (const e of [...lessons.flatMap((l) => l.exercises), ...moduleExercises]) {
      if (e.figures) struggling.push({ id: e.id, title: e.title, subject: s.title, averageScore: e.figures.averageScore, averageRetries: e.figures.averageRetries });
    }
    out.push({ id: s.id, title: s.title, figures: inSubject.length ? figuresOf(new Set(inSubject.map((e) => e.id))) : null, lessons, moduleExercises });
  }
  struggling.sort((a, b) => a.averageScore - b.averageScore || b.averageRetries - a.averageRetries);
  return { subjects: out, struggling: struggling.slice(0, STRUGGLING_SHOWN) };
}
