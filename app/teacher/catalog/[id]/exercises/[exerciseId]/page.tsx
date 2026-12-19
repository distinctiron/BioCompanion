import { ExerciseEditorPage } from "@/ui/ExerciseEditorPage";

/** ExerciseEditor for an existing Exercise. */
export default async function EditExercisePage({ params, searchParams }: { params: Promise<{ id: string; exerciseId: string }>; searchParams: Promise<{ error?: string }> }) {
  const { id, exerciseId } = await params;
  const q = await searchParams;
  return <ExerciseEditorPage subjectId={id} exerciseId={exerciseId} error={q.error} />;
}
