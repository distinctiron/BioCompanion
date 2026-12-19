"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { startAuthentication } from "@simplewebauthn/browser";
import { LABELS, type Lang, type Labels } from "@/i18n/labels";
import { FriendlyError } from "@/ui/FriendlyError";

type State =
  | { kind: "idle" }
  | { kind: "busy" }
  | { kind: "refused"; key: keyof Labels }
  | { kind: "sent" }
  | { kind: "failed"; retry: () => void };

/** The Teacher's way in on Login: a passkey, and nothing else. A lost device leads to a recovery link by email. */
export function PasskeySignIn({ lang }: { lang: Lang }) {
  const t = LABELS[lang];
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "idle" });
  const [recovering, setRecovering] = useState(false);
  const post = (path: string, body?: unknown) =>
    fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body ?? {}) });

  async function signIn() {
    setState({ kind: "busy" });
    try {
      const opts = await post("/passkeys/sign-in/options");
      if (!opts.ok) return setState({ kind: "failed", retry: () => void signIn() });
      let response;
      try {
        response = await startAuthentication({ optionsJSON: await opts.json() });
      } catch {
        return setState({ kind: "refused", key: "notSignedInPasskey" });
      }
      const res = await post("/passkeys/sign-in", { response });
      if (res.ok) {
        const { next } = (await res.json()) as { next: string };
        router.push(next);
        return;
      }
      setState(res.status >= 500 ? { kind: "failed", retry: () => void signIn() } : { kind: "refused", key: "notSignedInPasskey" });
    } catch {
      setState({ kind: "failed", retry: () => void signIn() });
    }
  }

  async function recover() {
    setState({ kind: "busy" });
    try {
      const res = await post("/passkeys/recovery");
      if (res.ok) return setState({ kind: "sent" });
      setState(res.status === 429 ? { kind: "refused", key: "tooManyRecoveryRequests" } : { kind: "failed", retry: () => void recover() });
    } catch {
      setState({ kind: "failed", retry: () => void recover() });
    }
  }

  return (
    <div className="login-teacher">
      {state.kind === "failed" && <FriendlyError title={t.somethingWentWrong} message={t.couldNotLoad} retryLabel={t.tryAgain} onRetry={state.retry} />}
      {state.kind === "refused" && (
        <p className="alert warning" role="alert">
          {t[state.key]}
        </p>
      )}
      {state.kind === "sent" && (
        <p className="alert info" role="status">
          {t.recoverySent}
        </p>
      )}
      <button type="button" className="btn ghost block" onClick={() => void signIn()} disabled={state.kind === "busy"}>
        {t.signInWithPasskey}
      </button>
      {!recovering ? (
        <button type="button" className="link link-button" onClick={() => setRecovering(true)}>
          {t.lostDevice}
        </button>
      ) : (
        <div className="alert info">
          <p>{t.recoveryExplained}</p>
          <button type="button" className="btn ghost small" onClick={() => void recover()} disabled={state.kind === "busy"}>
            {t.emailRecoveryLink}
          </button>
        </div>
      )}
    </div>
  );
}
