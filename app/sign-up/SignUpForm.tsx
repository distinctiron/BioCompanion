"use client";
import { MIN_PASSWORD_LENGTH } from "@/join-code";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LABELS, type Lang, type Labels } from "@/i18n/labels";
import { FriendlyError } from "@/ui/FriendlyError";

type State = { kind: "idle" } | { kind: "sending" } | { kind: "refused"; key: keyof Labels } | { kind: "failed" };

/** The SignUp form. Whatever goes wrong, what was typed stays. */
export function SignUpForm({ lang, code }: { lang: Lang; code: string }) {
  const t = LABELS[lang];
  const router = useRouter();
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", password: "", confirm: "", agreed: false });
  const [state, setState] = useState<State>({ kind: "idle" });
  const set = (field: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [field]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));

  async function send() {
    setState({ kind: "sending" });
    try {
      const res = await fetch("/api/join", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...form, code }) });
      if (res.ok) {
        const { next } = (await res.json()) as { next: string };
        router.push(next);
        return;
      }
      if (res.status >= 400 && res.status < 500) {
        const { error } = (await res.json().catch(() => ({}))) as { error?: keyof Labels };
        setState({ kind: "refused", key: error && error in t ? error : "fillEveryField" });
        return;
      }
      setState({ kind: "failed" });
    } catch {
      setState({ kind: "failed" });
    }
  }

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    void send();
  };

  return (
    <form className="form" onSubmit={onSubmit} noValidate>
      {state.kind === "failed" && <FriendlyError title={t.somethingWentWrong} message={t.couldNotSave} retryLabel={t.tryAgain} onRetry={() => void send()} />}
      {state.kind === "refused" && (
        <p className="alert warning" role="alert">
          {t[state.key]}
        </p>
      )}
      <div className="two">
        <label className="field">
          <span>{t.firstName}</span>
          <input name="firstName" autoComplete="given-name" placeholder="Maya" value={form.firstName} onChange={set("firstName")} required />
        </label>
        <label className="field">
          <span>{t.lastName}</span>
          <input name="lastName" autoComplete="family-name" placeholder="Patel" value={form.lastName} onChange={set("lastName")} required />
        </label>
      </div>
      <label className="field">
        <span>{t.schoolEmail}</span>
        <input type="email" name="email" autoComplete="email" placeholder={t.emailPlaceholder} value={form.email} onChange={set("email")} required />
      </label>
      <label className="field">
        <span>{t.password}</span>
        <input type="password" name="password" autoComplete="new-password" value={form.password} onChange={set("password")} required minLength={MIN_PASSWORD_LENGTH} />
      </label>
      <label className="field">
        <span>{t.confirmPassword}</span>
        <input type="password" name="confirm" autoComplete="new-password" value={form.confirm} onChange={set("confirm")} required />
      </label>
      <label className="check">
        <input type="checkbox" name="agreed" checked={form.agreed} onChange={set("agreed")} />
        <span>{t.agreeToRules}</span>
      </label>
      <button type="submit" className="btn primary block" disabled={state.kind === "sending"}>
        {t.createAccountAndJoin}
      </button>
    </form>
  );
}
