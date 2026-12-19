import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { app, signedInPerson, startPage } from "@/app-context";
import { labels } from "@/i18n/server";
import { joining, requestAddress } from "@/joining";
import { PublicPage } from "@/ui/PublicPage";
import { SignUpForm } from "./SignUpForm";

/**
 * SignUp: a Student account from name, school email and password, only with a Join code that
 * lets them in. There is no open sign-up and no teacher option.
 */
export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ code?: string }> }) {
  const me = await signedInPerson();
  if (me) redirect(startPage(me.role));
  const { lang, t } = await labels();
  const { code } = await searchParams;
  if (!code) redirect("/join");
  const checked = await joining((await app()).db).check(code, requestAddress(await headers()));
  const joiningLine = checked.ok
    ? (checked.teacherName ? t.joiningClassWith : t.joiningClassOnly)
        .replace("{class}", `${checked.className} · ${checked.level}`)
        .replace("{teacher}", checked.teacherName ?? "")
    : undefined;
  return (
    <PublicPage
      lang={lang}
      heading={t.createStudentAccount}
      intro={
        checked.ok && (
          <>
            <p className="muted">{joiningLine}</p>
            <span className="badge ok">{t.classCodeBadge.replace("{code}", checked.code)}</span>
          </>
        )
      }
    >
      {checked.ok ? (
        <>
          <section className="card">
            <SignUpForm lang={lang} code={checked.code} />
          </section>
          <div className="alert info" role="note">
            <strong>{t.progressPrivate}</strong>
            <ul className="plain-list">
              <li>{t.privacyQuestions}</li>
              <li>{t.privacyScores}</li>
              <li>{t.privacyOwnScores}</li>
            </ul>
          </div>
        </>
      ) : (
        <section className="card form">
          <p className="field-error" role="alert">
            {t[checked.reason]}
          </p>
          <Link className="btn ghost block" href="/join">
            {t.joinClass}
          </Link>
        </section>
      )}
      <p className="row center">
        <span className="muted">{t.alreadyHaveAccount}</span>
        <Link className="link" href="/login">
          {t.signIn}
        </Link>
      </p>
    </PublicPage>
  );
}
