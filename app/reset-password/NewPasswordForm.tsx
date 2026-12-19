"use client";
import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { LABELS, type Lang, type Labels } from "@/i18n/labels";
import { FriendlyError } from "@/ui/FriendlyError";

type State = { kind: "idle" } | { kind: "sending" } | { kind: "refused"; key: keyof Labels } | { kind: "failed" };

export function NewPasswordForm({ lang, token }: { lang: Lang; token: string }) {
  const t = LABELS[lang];
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });

  async function send() {
    if (password !== confirm) return setState({ kind: "refused", key: "passwordsDiffer" });
    setState({ kind: "sending" });
    try {
      const res = await fetch("/api/password-reset/new", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ token, password }) });
      if (res.ok) {
        router.push(((await res.json()) as { next: string }).next);
        return;
      }
      if (res.status >= 400 && res.status < 500) {
        const { error } = (await res.json().catch(() => ({}))) as { error?: keyof Labels };
        setState({ kind: "refused", key: error && error in t ? error : "resetLinkInvalid" });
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
        <span>{t.newPassword}</span>
        <input type="password" name="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} required />
      </label>
      <label className="field">
        <span>{t.confirmPassword}</span>
        <input type="password" name="confirm" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
      </label>
      <button type="submit" className="btn primary block" disabled={state.kind === "sending"}>
        {t.savePassword}
      </button>
      <Link className="link" href="/login">
        {t.backToSignIn}
      </Link>
    </form>
  );
}
