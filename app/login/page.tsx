import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { labels } from "@/i18n/server";
import { signedInPerson, startPage } from "@/app-context";
import { AppBar } from "@/ui/AppBar";
import { Logo } from "@/ui/Logo";
import { firstStart } from "@/passkey-routes";
import { LoginForm } from "./LoginForm";
import { PasskeySignIn } from "./PasskeySignIn";

/**
 * Login: email and password for Students; a passkey, and only a passkey, for the Teacher.
 * The sketched "Create an account" link and "Continue as teacher" button go (there is no
 * teacher sign-up); "Continue as student" waits for ticket 06.
 */
export default async function LoginPage() {
  // The setup email failing must not keep anyone from Login; the next visit tries again.
  await firstStart(await headers()).catch(() => console.error("first start: the passkey setup email could not be sent yet"));
  const me = await signedInPerson();
  if (me) redirect(startPage(me.role));
  const { lang, t } = await labels();
  return (
    <div className="public">
      <AppBar lang={lang} home="/login" />
      <main className="login">
        <section className="card login-card">
          <div className="login-head">
            <Logo size={48} />
            <h1>{t.welcomeBack}</h1>
            <p className="muted">{t.signInToContinue}</p>
          </div>
          <LoginForm lang={lang} />
          <hr />
          <div className="alert info" role="note">
            <strong>{t.teacherAccounts}</strong>
            <p>{t.teacherAccountsText}</p>
          </div>
          <PasskeySignIn lang={lang} />
        </section>
      </main>
    </div>
  );
}
