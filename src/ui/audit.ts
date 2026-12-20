import type { AuditEntry } from "../catalog";
import type { Labels } from "../i18n/labels";

/** One audit entry as the Teacher reads it: what was done, then the item ("Subject unpublished: Ecology"). */
export function auditText(e: AuditEntry, t: Labels): string {
  const what: Record<string, string> = {
    publish: t.auditPublish,
    unpublish: t.auditUnpublish,
    // A Visualization's deletion has no Subject; its item already says it is a Visualization.
    delete: e.subject_id ? t.auditDelete : t.auditMediaDelete,
    "lesson-unpublish": t.auditLessonUnpublish,
    "lesson-delete": t.auditLessonDelete,
    "exercise-publish": t.auditExercisePublish,
    "exercise-unpublish": t.auditExerciseUnpublish,
    "exercise-delete": t.auditExerciseDelete,
    "remove-student": t.auditRemoveStudent,
  };
  return `${what[e.action] ?? e.action}: ${e.item}`;
}
