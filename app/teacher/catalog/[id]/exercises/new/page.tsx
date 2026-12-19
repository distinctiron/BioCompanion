import { ExerciseEditorPage } from "@/ui/ExerciseEditorPage";

/** ExerciseEditor for a new Exercise, tied to the Module or Lesson named in the address. */
export default async function NewExercisePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ module?: string; lesson?: string; error?: string }> }) {
  const { id } = await params;
  const q = await searchParams;
  return <ExerciseEditorPage subjectId={id} moduleId={q.module} lessonId={q.lesson} error={q.error} />;
}
