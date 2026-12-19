import Link from "next/link";
import type { Lang } from "../i18n/labels";
import type { Person } from "../people";
import { Logo } from "./Logo";
import { LanguagePicker } from "./LanguagePicker";

export function AppBar({ lang, person, home }: { lang: Lang; person?: Person; home: string }) {
  const initials = person?.name.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
  return (
    <header className="appbar">
      <Link href={home} className="brand">
        <Logo />
        <span>Biology Companion</span>
      </Link>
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
