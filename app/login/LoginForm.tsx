"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LABELS, type Lang, type Labels } from "@/i18n/labels";
import { FriendlyError } from "@/ui/FriendlyError";

type State = { kind: "idle" } | { kind: "sending" } | { kind: "refused"; key: keyof Labels } | { kind: "failed" };

export function LoginForm({ lang }: { lang: Lang }) {
  const t = LABELS[lang];
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [state, setState] = useState<State>({ kind: "idle" });
  const [resetSent, setResetSent] = useState(false);

  /** Forgot password?: emails a reset link to the email typed above. */
  async function askForReset() {
    setResetSent(false);
    if (!email.trim()) {
      setState({ kind: "refused", key: "typeEmailFirst" });
      return;
    }
    setState({ kind: "sending" });
    try {
      const res = await fetch("/api/password-reset", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }) });
      if (!res.ok) throw new Error(String(res.status));
      setState({ kind: "idle" });
      setResetSent(true);
    } catch {
      setState({ kind: "failed" });
    }
  }

  async function send() {
    setResetSent(false);
    setState({ kind: "sending" });
    try {
      const res = await fetch("/sign-in", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password, remember }),
      });
      if (res.ok) {
        const { next } = (await res.json()) as { next: string };
        router.push(next);
        return;
      }
      if (res.status >= 400 && res.status < 500) {
        const { error } = (await res.json().catch(() => ({}))) as { error?: keyof Labels };
        setState({ kind: "refused", key: error && error in t ? error : "wrongEmailOrPassword" });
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
      <label className="field">
        <span>{t.email}</span>
        <input type="email" name="email" autoComplete="email" placeholder={t.emailPlaceholder} value={email} onChange={(e) => setEmail(e.target.value)} required />
      </label>
      <label className="field">
        <span>{t.password}</span>
        <input type="password" name="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </label>
      <label className="check">
        <input type="checkbox" name="remember" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
        <span>{t.rememberMe}</span>
      </label>
      <button type="submit" className="btn primary block" disabled={state.kind === "sending"}>
        {t.signIn}
      </button>
      <button type="button" className="link-button" onClick={() => void askForReset()} disabled={state.kind === "sending"}>
        {t.forgotPassword}
      </button>
      {resetSent && (
        <p className="alert info" role="status">
          {t.resetLinkSent}
        </p>
      )}
    </form>
  );
}
