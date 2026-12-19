import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { app } from "@/app-context";
import { classes } from "@/class";
import { saveClass } from "./actions";

/** ClassSetup: the Teacher creates the one Class, and sets when joining closes. */
export default async function ClassSetupPage({ searchParams }: { searchParams: Promise<{ saved?: string; problem?: string }> }) {
  const me = await requireRole("Teacher");
  const c = await classes((await app()).db).get();
  const { saved, problem } = await searchParams;
  return (
    <Shell person={me} active="/teacher/class">
      <div className="page-head">
        <h1>{c ? "Class setup" : "Create your class"}</h1>
      </div>
      <form action={saveClass} className="stack">
        <p className="muted">Set up the class your students will join with a code you hand out.</p>
        {saved && <div role="status" className="alert info">Saved</div>}
        {problem && <div role="alert" className="alert warning">Give the class a name and a level.</div>}
        <section className="card form" aria-labelledby="details">
          <h2 id="details">Class details</h2>
          <label className="field">Class name<input name="name" defaultValue={c?.name} placeholder="Year 10 Biology – Group B" required /></label>
          <label className="field">Level<input name="level" defaultValue={c?.level} placeholder="e.g. Year 9 or 1.g" required /></label>
          <p className="muted">Type any level label; there are no built-in year levels.</p>
        </section>
        <section className="card form" aria-labelledby="joining">
          <h2 id="joining">Joining</h2>
          <label className="field">Joining closes<input type="date" name="closes" defaultValue={c?.joiningClosesOn ?? ""} /></label>
          <label className="check"><input type="checkbox" name="closed" defaultChecked={c?.joiningClosed} />Close joining now</label>
          <p className="muted">Closing joining now stops new students joining straight away, whatever the closing date. Only students with the code can join; nobody can sign up openly or choose teacher access.</p>
        </section>
        {!c && <div className="alert info">A join code is generated when you create the class.</div>}
        <div className="row right">
          <button className="btn primary" type="submit">{c ? "Save" : "Create class"}</button>
        </div>
      </form>
    </Shell>
  );
}
