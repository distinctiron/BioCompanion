import type { Database } from "../db/database";

type Ids = { subjectId: string; exerciseId?: string };

const isPlaceholder = (value: string | undefined, name: string) => {
  if (!value) return false;
  try {
    return decodeURIComponent(value) === `[${name}]`;
  } catch {
    return false;
  }
};

/**
 * In check mode a page opened with its route's placeholders left in the address
 * (/teacher/catalog/[id]/exercises/[exerciseId]) shows the seeded example: the Subject that holds
 * the seeded visualization-based Exercise, and that Exercise. Real ids pass through untouched, and
 * outside check mode nothing is changed, so a placeholder is "not found" there.
 */
export async function checkExample(db: Database, checkMode: boolean, ids: Ids): Promise<Ids> {
  const wantSubject = isPlaceholder(ids.subjectId, "id");
  const wantExercise = isPlaceholder(ids.exerciseId, "exerciseId");
  if (!checkMode || (!wantSubject && !wantExercise)) return ids;
  const example = (await db.query<{ id: string; subject_id: string }>(
    "SELECT e.id, m.subject_id FROM exercises e JOIN modules m ON m.id = e.module_id ORDER BY (e.type = 'visualization') DESC, e.id LIMIT 1",
  ))[0];
  if (!example) return ids;
  return { subjectId: wantSubject ? example.subject_id : ids.subjectId, exerciseId: wantExercise ? example.id : ids.exerciseId };
}
