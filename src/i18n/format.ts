import type { Lang } from "./labels";

/** A date and time for people to read, in their language and always in UTC so it is the same for everyone. */
export function formatDateTime(at: string | Date, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === "da" ? "da-DK" : "en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(at)) + " UTC";
}
