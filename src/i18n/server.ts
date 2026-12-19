import "server-only";
import { cookies } from "next/headers";
import { personFromSession } from "../app-context";
import { SESSION_COOKIE } from "../session";
import { LABELS, isLang, type Lang, type Labels } from "./labels";
import type { Person } from "../people";

export const LANG_COOKIE = "lang";

/** The signed-in person, if any, read from the request's cookies. */
export async function signedInPerson(): Promise<Person | undefined> {
  return personFromSession((await cookies()).get(SESSION_COOKIE)?.value);
}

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
