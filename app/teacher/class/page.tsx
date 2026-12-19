import Link from "next/link";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { app } from "@/app-context";
import { labels } from "@/i18n/server";
import { classes } from "@/class";
import { saveClass } from "./actions";

/** ClassSetup: the Teacher creates the one Class, and sets when joining closes. */
export default async function ClassSetupPage({ searchParams }: { searchParams: Promise<{ saved?: string; problem?: string }> }) {
  const me = await requireRole("Teacher");
  const klass = await classes((await app()).db).get();
  const { t } = await labels(me);
  const { saved, problem } = await searchParams;
  return (
    <Shell person={me} active="/teacher/class">
      <div className="page-head">
        <h1>{klass ? t.classSetup : t.createYourClass}</h1>
      </div>
      <form action={saveClass} className="stack">
        <p className="muted">{t.classSetupIntro}</p>
        {saved && <div role="status" className="alert info">{t.saved}</div>}
        {problem && <div role="alert" className="alert warning">{t.classProblem}</div>}
        <section className="card form" aria-labelledby="details">
          <h2 id="details">{t.classDetails}</h2>
          <label className="field">{t.className}<input name="name" defaultValue={klass?.name} placeholder={t.classNamePlaceholder} required /></label>
          <label className="field">{t.level}<input name="level" defaultValue={klass?.level} placeholder={t.levelPlaceholder} required /></label>
          <p className="muted">{t.levelHint}</p>
        </section>
        <section className="card form" aria-labelledby="joining">
          <h2 id="joining">{t.joining}</h2>
          <label className="field">{t.joiningCloses}<input type="date" name="closes" defaultValue={klass?.joiningClosesOn ?? ""} /></label>
          <label className="check"><input type="checkbox" name="closed" defaultChecked={klass?.joiningClosed} />{t.closeJoiningNow}</label>
          <p className="muted">{t.joiningHint}</p>
        </section>
        {!klass && <div className="alert info">{t.codeGenerated}</div>}
        <div className="row right">
          <Link className="btn ghost" href="/teacher/catalog">{t.cancel}</Link>
          <button className="btn primary" type="submit">{klass ? t.save : t.createClass}</button>
        </div>
      </form>
    </Shell>
  );
}
