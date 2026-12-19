import type { Labels } from "@/i18n/labels";
import type { AskedFrom } from "@/assistant";

/** Where a Conversation was asked from, in the reader's language: the Subject's title (and the item's kind and title), or the page's name. None for anywhere else. */
export function askedFromLabel(from: AskedFrom, t: Labels): string | null {
  const item = { lesson: t.lesson, exercise: t.exercise, visualization: t.vizField } as const;
  const page = { catalog: t.catalog, progress: t.progress, questions: t.myQuestions, account: t.myAccount } as const;
  if (from.kind === "subject") return from.subject;
  if (from.kind in item) return `${from.subject} · ${item[from.kind as keyof typeof item]}: ${from.title}`;
  if (from.kind in page) return page[from.kind as keyof typeof page];
  return null;
}
