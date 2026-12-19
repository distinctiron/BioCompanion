import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { app, signedInPerson, startPage } from "@/app-context";
import { labels } from "@/i18n/server";
import { joining, requestAddress, type CodeCheck } from "@/joining";
import { PublicPage } from "@/ui/PublicPage";
import { JoinCodeForm } from "./JoinCodeForm";

/** JoinClass: type the Join code, or arrive by an Invite link with it filled in and checked. */
export async function JoinClass({ code }: { code?: string }) {
  const me = await signedInPerson();
  if (me) redirect(startPage(me.role));
  const { lang, t } = await labels();
  let checked: CodeCheck | undefined;
  if (code) checked = await joining((await app()).db).check(code, requestAddress(await headers()));
  return (
    <PublicPage lang={lang} heading={t.joinYourClass} intro={<p className="muted">{t.enterClassCode}</p>}>
      <section className="card">
        <h2>{t.classCode}</h2>
        <JoinCodeForm lang={lang} initialCode={code ?? ""} initialCheck={checked} />
      </section>
      <section className="card">
        <h2>{t.gotInviteLink}</h2>
        <p>{t.inviteLinkFillsCode}</p>
      </section>
      <div className="alert info" role="note">
        <strong>{t.noCode}</strong>
        <p>{t.noCodeText}</p>
      </div>
      <p className="row center">
        <span className="muted">{t.alreadyJoined}</span>
        <Link className="link" href="/login">
          {t.signIn}
        </Link>
      </p>
    </PublicPage>
  );
}
