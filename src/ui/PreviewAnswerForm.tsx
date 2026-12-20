"use client";
import { useActionState } from "react";
import type { AttemptResult } from "../exercises";
import { AnswerAlerts, ResultPanel, type ResultLabels } from "./exercise-result";
import { LinkButtons } from "./page-frame";

/** What Preview's answer gives back: a result, or why there is none. Lives in this page only; nothing keeps it. */
export type PreviewState = { result?: AttemptResult; choose?: boolean; rephrase?: boolean };

/**
 * The Exercise page's form in Preview: the answer is posted to the Teacher's preview action, scored
 * there and shown here. It is never in the address and never saved.
 */
export function PreviewAnswerForm({ action, title, short, everything, note, links, t, children }: {
  action: (prev: PreviewState, form: FormData) => Promise<PreviewState>;
  title: string; short: boolean; everything?: boolean; note: string; links: { href: string; label: string }[]; t: ResultLabels; children: React.ReactNode;
}) {
  const [state, send, pending] = useActionState(action, {});
  return (
    <>
      {state.result && <ResultPanel result={state.result} short={short} note={note} t={t} />}
      <form action={send} className="form panel" aria-label={title}>
        {children}
        <AnswerAlerts short={short} everything={everything} choose={state.choose} rephrase={state.rephrase} t={t} />
        <div className="actions">
          <button type="submit" className="btn primary" disabled={pending}>{state.result ? t.tryAgain : t.checkAnswer}</button>
          <LinkButtons links={links} />
        </div>
      </form>
    </>
  );
}
