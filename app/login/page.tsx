import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { labels } from "@/i18n/server";
import { firstStart, signedInPerson, siteOf, startPage } from "@/app-context";
import { PublicPage } from "@/ui/PublicPage";
import { LoginForm } from "./LoginForm";
import { PasskeySignIn } from "./PasskeySignIn";

/**
 * Login: email and password for Students, and a password reset link by email; a passkey, and
 * only a passkey, for the Teacher. The sketched "Create an account" link and "Continue as
 * teacher" button go: Students join only with the Join code, and there is no teacher sign-up.
 * "Continue as student" stays, as sketched, and leads to the Catalog; the Catalog lets in only
 * a signed-in Student and sends anyone else back here.
 */
export default async function LoginPage({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  // First start without APP_URL (see firstStart); with APP_URL it ran as the server started, and this
  // only tries again an email that failed then. It never fails, so it keeps nobody from Login.
  await firstStart(await siteOf(await headers()));
  const me = await signedInPerson();
  if (me) redirect(startPage(me.role));
  const { lang, t } = await labels();
  const { deleted } = await searchParams;
  return (
    <PublicPage lang={lang} heading={t.welcomeBack} intro={<p className="muted">{t.signInToContinue}</p>}>
      {deleted && <p className="alert info" role="status">{t.accountDeleted}</p>}
      <section className="card">
        <LoginForm lang={lang} />
      </section>
      <div className="alert info" role="note">
        <strong>{t.teacherAccounts}</strong>
        <p>{t.teacherAccountsText}</p>
      </div>
      <section className="card">
        <a className="btn ghost block" href="/catalog">
          {t.continueAsStudent}
        </a>
        <PasskeySignIn lang={lang} />
      </section>
    </PublicPage>
  );
}
