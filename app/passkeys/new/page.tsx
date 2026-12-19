import { labels } from "@/i18n/server";
import { teacherAccountOf } from "@/app-context";
import { AppBar } from "@/ui/AppBar";
import { Logo } from "@/ui/Logo";
import { PasskeyRegister } from "@/ui/PasskeyRegister";

/**
 * Where a setup or recovery link leads: it lets a new passkey be registered on this device, once,
 * and nothing else. Opening it uses nothing up (mail scanners open links too); registering does.
 * Not sketched in spec/app.ui: an open question in the Comments of ticket 03.
 */
export default async function NewPasskeyPage({ searchParams }: { searchParams: Promise<{ link?: string }> }) {
  const { link } = await searchParams;
  const { lang, t } = await labels();
  const works = Boolean(link) && (await (await teacherAccountOf()).linkWorks(link!));
  return (
    <div className="public">
      <AppBar lang={lang} home="/login" />
      <main className="login">
        <section className="card login-card">
          <div className="login-head">
            <Logo size={48} />
            <h1>{works ? t.registerNewPasskey : t.linkNoLongerWorks}</h1>
            <p className="muted">{works ? t.registerPasskeyText : t.linkNoLongerWorksText}</p>
          </div>
          {works ? (
            <PasskeyRegister lang={lang} link={link} buttonLabel="registerPasskey" />
          ) : (
            <a className="btn ghost block" href="/login">
              {t.goToSignIn}
            </a>
          )}
        </section>
      </main>
    </div>
  );
}
