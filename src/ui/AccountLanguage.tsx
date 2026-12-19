"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { chooseLanguage } from "../i18n/actions";
import { LANGUAGES, LANGUAGE_NAMES, type Lang } from "../i18n/labels";

/** The App language select on MyAccount: choosing switches every label at once. */
export function AccountLanguage({ lang, label }: { lang: Lang; label: string }) {
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  return (
    <label className="field">
      {label}
      <select
        name="language"
        value={lang}
        disabled={pending}
        onChange={(e) => {
          const next = e.target.value;
          startTransition(async () => {
            await chooseLanguage(next);
            router.refresh();
          });
        }}
      >
        {LANGUAGES.map((l) => (
          <option key={l} value={l}>
            {LANGUAGE_NAMES[l]}
          </option>
        ))}
      </select>
    </label>
  );
}
