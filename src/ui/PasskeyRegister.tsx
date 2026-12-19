"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { startRegistration } from "@simplewebauthn/browser";
import { LABELS, type Lang, type Labels } from "../i18n/labels";
import { FriendlyError } from "./FriendlyError";
import { postJson } from "./post-json";

type State = { kind: "idle" } | { kind: "busy" } | { kind: "done" } | { kind: "refused"; key: keyof Labels } | { kind: "failed" };

/** What a refused answer from /passkeys/register(/options) shows: a gone link (410), a server fault, or no passkey made. */
function refusedState(res: Response): State {
  if (res.status === 410) return { kind: "refused", key: "linkNoLongerWorksText" };
  return res.status >= 500 ? { kind: "failed" } : { kind: "refused", key: "passkeyNotMade" };
}

/**
 * Registers a passkey on this device: for the holder of a setup or recovery link (which only
 * lets a passkey be registered, and signs nobody in), or for the signed-in Teacher.
 */
export function PasskeyRegister({ lang, link, buttonLabel }: { lang: Lang; link?: string; buttonLabel: keyof Labels }) {
  const t = LABELS[lang];
  const router = useRouter();
  const [name, setName] = useState("");
  const [state, setState] = useState<State>({ kind: "idle" });

  async function send() {
    setState({ kind: "busy" });
    try {
      const opts = await postJson("/passkeys/register/options", { link });
      if (!opts.ok) return setState(refusedState(opts));
      let response;
      try {
        response = await startRegistration({ optionsJSON: await opts.json() });
      } catch {
        return setState({ kind: "refused", key: "passkeyNotMade" });
      }
      const res = await postJson("/passkeys/register", { link, response, name });
      if (!res.ok) return setState(refusedState(res));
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
