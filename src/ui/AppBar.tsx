import Link from "next/link";
import type { Lang } from "../i18n/labels";
import type { Person } from "../people";
import { Logo } from "./Logo";
import { LanguagePicker } from "./LanguagePicker";

/** `search`: the field between the logo and the language picker; it asks `action` for `?q=` what was typed. */
export function AppBar({ lang, person, home, search }: { lang: Lang; person?: Person; home: string; search?: { action: string; label: string; value?: string } }) {
  const initials = person?.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <header className="appbar">
      <Link href={home} className="brand">
        <Logo />
        <span>Biology Companion</span>
      </Link>
      {search && (
        <form method="get" action={search.action} role="search" className="appbar-search">
          <input type="search" name="q" aria-label={search.label} placeholder={search.label} defaultValue={search.value} />
        </form>
      )}
      <span className="spacer" />
      <LanguagePicker lang={lang} />
      {person && (
        <span className="avatar" title={person.name} aria-label={person.name}>
          {initials}
        </span>
      )}
    </header>
  );
}
