import { ExerciseEditorPage } from "@/ui/ExerciseEditorPage";

/** ExerciseEditor for an existing Exercise. */
export default async function EditExercisePage({ params }: { params: Promise<{ id: string; exerciseId: string }> }) {
  const { id, exerciseId } = await params;
  return <ExerciseEditorPage subjectId={id} exerciseId={exerciseId} />;
}
