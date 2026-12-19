import Link from "next/link";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import { accountStore } from "@/app-context";
import { AccountLanguage } from "@/ui/AccountLanguage";
import type { Labels } from "@/i18n/labels";

export const dynamic = "force-dynamic";

const ERRORS = { nameEmpty: "nameEmpty", wrongPassword: "wrongPassword", passwordTooShort: "passwordTooShort" } as const satisfies Record<string, keyof Labels>;

/**
 * MyAccount: the Student's profile (name to correct, school email that cannot change), the App
 * language, the privacy note, the download of their data and Delete account. Delete my account opens
 * the ConfirmDelete dialog (?delete=1); nothing is deleted until DELETE is typed and confirmed.
 */
export default async function MyAccountPage({ searchParams }: { searchParams: Promise<{ saved?: string; error?: string; delete?: string }> }) {
  const me = await requireRole("Student");
  const { t, lang } = await labels(me);
  const q = await searchParams;
  const profile = (await (await accountStore()).profile(me.id))!;
  const joined = new Intl.DateTimeFormat(lang === "da" ? "da-DK" : "en-GB", { dateStyle: "medium", timeZone: "UTC" }).format(profile.joinedAt);
  const error = q.error && q.error in ERRORS ? t[ERRORS[q.error as keyof typeof ERRORS]] : undefined;
  const saved = q.saved === "name" ? t.nameSaved : q.saved === "password" ? t.passwordChanged : undefined;
  const initials = profile.name.split(" ").map((w) => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();
  return (
    <Shell person={me} active="/account">
      <div className="page-head">
        <h1>{t.myAccount}</h1>
      </div>
      <div className="stack account">
        {saved && <p className="alert info" role="status">{saved}</p>}
        {error && <p className="alert warning" role="alert">{error}</p>}

        <section className="card" aria-labelledby="profile-heading">
          <h2 id="profile-heading">{t.profile}</h2>
          <div className="account-person">
            <span className="avatar" aria-hidden="true">{initials}</span>
            <div>
              <strong>{profile.name}</strong>
              <p className="muted">{profile.email}</p>
            </div>
          </div>
          <p className="muted">
            {profile.className ? t.classJoined.replace("{class}", profile.className).replace("{date}", joined) : t.noClassJoined.replace("{date}", joined)}
          </p>
          <form method="post" action="/api/account/name" className="form account-form">
            <label className="field">
              {t.name}
              <input name="name" defaultValue={profile.name} required maxLength={200} autoComplete="name" />
            </label>
            <p className="muted">{t.emailCannotChange}</p>
            <button type="submit" className="btn ghost">{t.saveName}</button>
          </form>
        </section>

        <section className="card" aria-labelledby="password-heading">
          <h2 id="password-heading">{t.changePassword}</h2>
          <form method="post" action="/api/account/password" className="form account-form">
            <label className="field">
              {t.currentPassword}
              <input type="password" name="current" required autoComplete="current-password" />
            </label>
            <label className="field">
              {t.newPassword}
              <input type="password" name="password" required minLength={8} autoComplete="new-password" />
            </label>
            <button type="submit" className="btn ghost">{t.changePassword}</button>
          </form>
        </section>

        <section className="card" aria-labelledby="language-heading">
          <h2 id="language-heading">{t.language}</h2>
          <AccountLanguage lang={lang} label={t.appLanguage} />
          <p className="muted">{t.contentLanguageNote}</p>
        </section>

        <section className="card" aria-labelledby="privacy-heading">
          <h2 id="privacy-heading">{t.privacy}</h2>
          <p>{t.privacyText}</p>
        </section>

        <section className="card" aria-labelledby="data-heading">
          <h2 id="data-heading">{t.yourData}</h2>
          <p>{t.yourDataText}</p>
          <a href="/api/account/data" download className="btn ghost account-action">
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14" />
            </svg>
            {t.downloadMyData}
          </a>
        </section>

        <section className="card" aria-labelledby="delete-heading">
          <h2 id="delete-heading">{t.deleteAccount}</h2>
          <p>{t.deleteAccountText}</p>
          <Link href="/account?delete=1" className="btn danger account-action" scroll={false}>{t.deleteMyAccount}</Link>
        </section>
      </div>

      {q.delete && (
        <div className="confirm-backdrop">
          <dialog open className="confirm-dialog" aria-labelledby="delete-account-heading">
            <h2 id="delete-account-heading">{t.deleteAccountHeading}</h2>
            <p>{t.deleteAccountWarning}</p>
            {q.error === "confirm" && <p className="field-error" role="alert">{t.typeDeleteExactly}</p>}
            <form method="post" action="/api/account/delete" className="form">
              <label className="field">
                {t.typeDeleteToConfirm}
                <input name="confirm" placeholder="DELETE" autoComplete="off" required autoFocus />
              </label>
              <div className="confirm-actions">
                <Link href="/account" className="btn ghost" scroll={false}>{t.cancel}</Link>
                <button type="submit" className="btn danger">{t.deleteAccount}</button>
              </div>
            </form>
          </dialog>
        </div>
      )}
    </Shell>
  );
}
