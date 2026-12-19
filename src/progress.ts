import type { Database } from "./db/database";
import { catalog, type Module, type Subject } from "./catalog";
import { exercises, type ExerciseType } from "./exercises";

export type ExerciseProgress = { id: string; title: string; type: ExerciseType; done: boolean; score: number | null; awaiting: boolean; aiMarked: boolean; at: string | null };
/** started: opened, or one of its Exercises Done; shown "In progress" while not Done. */
export type LessonProgress = { id: string; title: string; done: boolean; started: boolean; exercises: ExerciseProgress[] };
/** A Module is started when one of its Lessons is started or one of its Exercises is Done. */
export type ModuleProgress = Module & { done: boolean; started: boolean; lessons: LessonProgress[]; exercises: ExerciseProgress[] };
export type SubjectProgress = { subject: Subject; modules: ModuleProgress[]; done: boolean; percent: number };

/**
 * What a Student has done, per Published Subject, Module and Lesson. An Exercise is Done on
 * submit; a Lesson when all its Exercises are Done (opened, when it has none); a Module when all
 * its Published Lessons and its own Exercises are Done. Publishing a new item undoes Done.
 */
export async function studentProgress(db: Database, personId: string): Promise<SubjectProgress[]> {
  const ex = exercises(db);
  const [subjects, visible, scores, allModules] = await Promise.all([catalog(db).published(), ex.visible(), ex.latestScores(personId), catalog(db).allModules()]);
  const lessons = await db.query<{ id: string; module_id: string; title: string; opened: boolean }>(
    `SELECT l.id, l.module_id, l.published_title AS title, (o.person_id IS NOT NULL) AS opened
     FROM lessons l LEFT JOIN lesson_opens o ON o.lesson_id = l.id AND o.person_id = $1
     WHERE l.status = 'published' ORDER BY l.position`,
    [personId],
  );
  const exProgress = (e: (typeof visible)[number]): ExerciseProgress => ({ id: e.id, title: e.title, type: e.type, done: scores.has(e.id), score: scores.get(e.id)?.score ?? null, awaiting: scores.get(e.id)?.awaiting ?? false, aiMarked: scores.get(e.id)?.aiMarked ?? false, at: scores.get(e.id)?.at ?? null });
  const out: SubjectProgress[] = [];
  for (const subject of subjects) {
    const modules: ModuleProgress[] = [];
    for (const m of allModules.filter((m) => m.subject_id === subject.id)) {
      const ls = lessons
        .filter((l) => l.module_id === m.id)
        .map<LessonProgress>((l) => {
          const own = visible.filter((e) => e.lesson_id === l.id).map(exProgress);
          const done = own.length ? own.every((e) => e.done) : l.opened;
          return { id: l.id, title: l.title, exercises: own, done, started: done || l.opened || own.some((e) => e.done) };
        });
      const own = visible.filter((e) => e.module_id === m.id && !e.lesson_id).map(exProgress);
      const items = [...ls, ...own, ...ls.flatMap((l) => l.exercises)];
      modules.push({ ...m, lessons: ls, exercises: own, done: items.length > 0 && ls.every((l) => l.done) && own.every((e) => e.done), started: ls.some((l) => l.started) || items.some((i) => i.done) });
    }
    const items = modules.flatMap((m) => [...m.lessons, ...m.exercises, ...m.lessons.flatMap((l) => l.exercises)]);
    out.push({ subject, modules, done: modules.length > 0 && modules.every((m) => m.done), percent: items.length ? Math.round((100 * items.filter((i) => i.done).length) / items.length) : 0 });
  }
  return out;
}
