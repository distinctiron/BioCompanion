"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { startRegistration } from "@simplewebauthn/browser";
import { LABELS, type Lang, type Labels } from "../i18n/labels";
import { FriendlyError } from "./FriendlyError";

type State = { kind: "idle" } | { kind: "busy" } | { kind: "done" } | { kind: "refused"; key: keyof Labels } | { kind: "failed" };

/**
 * Registers a passkey on this device: for the holder of a setup or recovery link (which only
 * lets a passkey be registered, and signs nobody in), or for the signed-in Teacher.
 */
export function PasskeyRegister({ lang, link, buttonLabel }: { lang: Lang; link?: string; buttonLabel: keyof Labels }) {
  const t = LABELS[lang];
  const router = useRouter();
  const [name, setName] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });

  async function post(path: string, body: unknown) {
    return fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  }

  async function send() {
    setState({ kind: "busy" });
    try {
      const opts = await post("/passkeys/register/options", { link });
      if (opts.status === 410) return setState({ kind: "refused", key: "linkNoLongerWorksText" });
      if (!opts.ok) return setState(opts.status >= 500 ? { kind: "failed" } : { kind: "refused", key: "passkeyNotMade" });
      let response;
      try {
        response = await startRegistration({ optionsJSON: await opts.json() });
      } catch {
        return setState({ kind: "refused", key: "passkeyNotMade" });
      }
      const res = await post("/passkeys/register", { link, response, name });
      if (res.status === 410) return setState({ kind: "refused", key: "linkNoLongerWorksText" });
      if (!res.ok) return setState(res.status >= 500 ? { kind: "failed" } : { kind: "refused", key: "passkeyNotMade" });
      setName("");
      setState({ kind: "done" });
      if (!link) router.refresh();
    } catch {
      setState({ kind: "failed" });
    }
  }

  if (link && state.kind === "done") {
    return (
      <div className="form">
        <p className="alert info" role="status">
          {t.passkeyRegistered}
        </p>
        <p>{t.addSecondPasskey}</p>
        <a className="btn primary block" href="/login">
          {t.goToSignIn}
        </a>
      </div>
    );
  }

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        void send();
      }}
    >
      {state.kind === "failed" && <FriendlyError title={t.somethingWentWrong} message={t.couldNotSave} retryLabel={t.tryAgain} onRetry={() => void send()} />}
      {state.kind === "refused" && (
        <p className="alert warning" role="alert">
          {t[state.key]}
        </p>
      )}
      {state.kind === "done" && (
        <p className="alert info" role="status">
          {t.passkeyAdded}
        </p>
      )}
      <label className="field">
        <span>{t.namePasskey}</span>
        <input name="name" maxLength={60} placeholder={t.namePasskeyPlaceholder} value={name} onChange={(e) => setName(e.target.value)} />
      </label>
      <button type="submit" className="btn primary block" disabled={state.kind === "busy"}>
        {t[buttonLabel]}
      </button>
    </form>
  );
}
