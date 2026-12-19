import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Shell } from "@/ui/Shell";
import { requireRole } from "@/ui/access";
import { labels } from "@/i18n/server";
import { teacherAccountOf } from "@/app-context";
import { PasskeyRegister } from "@/ui/PasskeyRegister";

async function removePasskey(form: FormData) {
  "use server";
  const me = await requireRole("Teacher");
  const result = await (await teacherAccountOf()).remove(me, String(form.get("id") ?? ""));
  revalidatePath("/teacher/passkeys");
  redirect(`/teacher/passkeys?${result === "removed" ? "removed=1" : result === "last" ? "kept=1" : ""}`);
}

/**
 * Passkeys: the Teacher lists, adds and removes the passkeys that sign in to the account.
 * Not sketched in spec/app.ui: an open question in the Comments of ticket 03.
 */
export default async function PasskeysPage({ searchParams }: { searchParams: Promise<{ removed?: string; kept?: string }> }) {
  const me = await requireRole("Teacher");
  const { lang, t } = await labels(me);
  const { removed, kept } = await searchParams;
  const passkeys = await (await teacherAccountOf()).passkeys(me);
  const date = (d: Date) => d.toLocaleDateString(lang === "da" ? "da-DK" : "en-GB", { day: "numeric", month: "short", year: "numeric" });
  return (
    <Shell person={me} active="/teacher/passkeys">
      <div className="page-head">
        <h1>{t.passkeys}</h1>
      </div>
      <p className="muted">{t.passkeysIntro}</p>
      {removed && (
        <p className="alert info" role="status">
          {t.passkeyRemoved}
        </p>
      )}
      {kept && (
        <p className="alert warning" role="alert">
          {t.onlyPasskeyKept}
        </p>
      )}
      {passkeys.length < 2 && (
        <p className="alert warning" role="note">
          {t.addSecondPasskey}
        </p>
      )}
      <section className="card stack">
        <h2>{t.yourPasskeys}</h2>
        {passkeys.length === 0 ? (
          <p className="muted">{t.noPasskeysYet}</p>
        ) : (
          <ul className="passkey-list">
            {passkeys.map((p) => (
              <li key={p.id}>
                <div>
                  <strong>{p.name}</strong>
                  <p className="muted">
                    {t.added} {date(p.addedAt)} · {p.lastUsedAt ? `${t.lastUsed} ${date(p.lastUsedAt)}` : t.neverUsed}
                  </p>
                </div>
                <form action={removePasskey}>
                  <input type="hidden" name="id" value={p.id} />
                  <button type="submit" className="btn ghost small">
                    {t.remove}
                  </button>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="card stack">
        <h2>{t.addPasskey}</h2>
        <PasskeyRegister lang={lang} buttonLabel="addPasskey" />
      </section>
    </Shell>
  );
}
