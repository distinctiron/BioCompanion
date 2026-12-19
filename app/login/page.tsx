import { redirect } from "next/navigation";
import { labels, signedInPerson } from "@/i18n/server";
import { startPage } from "@/app-context";
import { AppBar } from "@/ui/AppBar";
import { Logo } from "@/ui/Logo";
import { LoginForm } from "./LoginForm";

/** Login: email and password for Students. No account creation here and no teacher button. */
export default async function LoginPage() {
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
        </section>
      </main>
    </div>
  );
}
