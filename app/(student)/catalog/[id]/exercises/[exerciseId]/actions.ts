"use server";
import { exerciseStore, signedInPerson } from "@/app-context";
import { answerFrom } from "@/form-entries";
import type { PreviewState } from "@/ui/PreviewAnswerForm";

/**
 * The Teacher's Preview answer, posted: scored against the working copy's Answer key with the same
 * marking a Student's Attempt gets, and given back to the page only. Nothing is stored. Anyone but
 * the Teacher gets nothing back, as an Exercise they cannot open.
 */
export async function previewAnswer(exerciseId: string, _prev: PreviewState, form: FormData): Promise<PreviewState> {
  const me = await signedInPerson();
  if (me?.role !== "Teacher") return {};
  const tried = await (await exerciseStore()).preview(exerciseId, { ...answerFrom(form), reasoning: undefined });
  const r = tried?.result;
  if (!r) return {};
  if (r === "no-answer") return { choose: true };
  if (r === "blocked") return { rephrase: true };
  return { result: r };
}
