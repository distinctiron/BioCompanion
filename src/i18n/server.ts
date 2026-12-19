import "server-only";
import { cookies } from "next/headers";
import { signedInPerson } from "../app-context";
import { LABELS, isLang, type Lang, type Labels } from "./labels";
import type { Person } from "../people";

export const LANG_COOKIE = "lang";

/** The chosen language: the signed-in person's, else the one picked on this device, else English. */
export async function chosenLanguage(person?: Person): Promise<Lang> {
  if (person) return person.language;
  const fromCookie = (await cookies()).get(LANG_COOKIE)?.value;
  return isLang(fromCookie) ? fromCookie : "en";
}

export async function labels(person?: Person): Promise<{ lang: Lang; t: Labels }> {
  const lang = await chosenLanguage(person ?? (await signedInPerson()));
  return { lang, t: LABELS[lang] };
}
