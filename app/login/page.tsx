import Link from "next/link";
import { redirect } from "next/navigation";
import { labels } from "@/i18n/server";
import { signedInPerson, startPage } from "@/app-context";
import { PublicPage } from "@/ui/PublicPage";
import { LoginForm } from "./LoginForm";

/**
 * Login: email and password for Students, and a password reset link by email. Its "Create an account"
 * link goes to Join (sign-up needs a class code). It has no "Continue as teacher" button: Students join only with the
 * Join code, and the Teacher signs in with a passkey (ticket 03).
 */
export default async function LoginPage() {
  const me = await signedInPerson();
  if (me) redirect(startPage(me.role));
  const { lang, t } = await labels();
  return (
    <PublicPage lang={lang} heading={t.welcomeBack} intro={<p className="muted">{t.signInToContinue}</p>}>
      <section className="card">
        <LoginForm lang={lang} />
      </section>
      <hr />
      <p className="row center">
        <span className="muted">{t.newToApp}</span>
        <Link className="link" href="/join">
          {t.createAccount}
        </Link>
      </p>
      <div className="alert info" role="note">
        <strong>{t.teacherAccounts}</strong>
        <p>{t.teacherAccountsText}</p>
      </div>
    </PublicPage>
  );
}
