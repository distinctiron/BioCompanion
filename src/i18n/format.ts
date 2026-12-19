import type { Lang } from "./labels";

const locale = (lang: Lang) => (lang === "da" ? "da-DK" : "en-GB");

/** A date for people to read, in their language and in UTC. */
export function formatDate(at: string | Date, lang: Lang): string {
  return new Intl.DateTimeFormat(locale(lang), { dateStyle: "medium", timeZone: "UTC" }).format(new Date(at));
}

/** A date and time for people to read, in their language and always in UTC so it is the same for everyone. */
export function formatDateTime(at: string | Date, lang: Lang): string {
  return new Intl.DateTimeFormat(locale(lang), { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(at)) + " UTC";
}
