"use server";
import { cookies } from "next/headers";
import { app } from "../app-context";
import { people } from "../people";
import { isLang } from "./labels";
import { LANG_COOKIE, signedInPerson } from "./server";

/** Switches the app's labels for this person (and this device) between English and Dansk. */
export async function chooseLanguage(lang: string): Promise<void> {
  if (!isLang(lang)) return;
  (await cookies()).set(LANG_COOKIE, lang, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  const me = await signedInPerson();
  if (me) await people((await app()).db).setLanguage(me.id, lang);
}
