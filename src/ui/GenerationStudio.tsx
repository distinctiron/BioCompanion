"use client";

import { useEffect, useState } from "react";
import { simulationDocument } from "../simulation";
import type { StudioAnswer, StudioDraft } from "../studio";
import { postJson } from "./post-json";
import { SimulationFrame } from "./SimulationFrame";
import { StudioExerciseTry, type TryWords } from "./StudioExerciseTry";

/** The studio's kinds and ratings, in the order of the Danish words (the values sent are always these). */
const KINDS = ["Visualization", "Quick knowledge check", "Multiple choice", "Label the diagram", "Short answer", "Ordering", "Visualization-based", "Simulation"];
const RATINGS = ["Very useful", "Somewhat", "Not useful"];

export type StudioWords = {
  heading: string; make: string; newDraft: string; kinds: string[]; assistant: string; message: string; placeholder: string; send: string;
  you: string; thinking: string; aiNote: string; conversation: string; noConversation: string;
  preview: string; draftBadge: string; approvedBadge: string; studentPreview: string; previewNote: string; nothingYet: string;
  reviewGate: string; checked: string; askForChanges: string; approve: string; gateRule: string; notChecked: string; approved: string; changesHint: string;
  feedback: string; useful: string; ratings: string[]; whatChange: string; sendFeedback: string; feedbackSaved: string; feedbackFailed: string;
  couldNot: string; unusable: string; blocked: string; retry: string;
  frame: { loading: string; failed: string; title: string; settings: string; result: string; needsScripts: string; play: string; pause: string; reset: string };
  tryIt: TryWords;
};
type Line = { role: "you" | "assistant" | "problem"; text: string };

/**
 * GenerationStudio: the Teacher describes what to make, the assistant drafts it, and the draft runs in the
 * student preview (the locked Simulation frame: nothing saved or counted). Approve draft needs the accuracy
 * box ticked (the server refuses otherwise); Ask for changes keeps it a draft. A failure keeps the last draft.
 * An exercise draft is tried in its own form (StudioExerciseTry). New draft starts afresh: Make can be chosen again.
 */
export function GenerationStudio({ initial, words }: { initial: StudioDraft | null; words: StudioWords }) {
  const [kind, setKind] = useState(initial?.kind ?? KINDS[0]);
  const [draft, setDraft] = useState<StudioDraft | null>(initial);
  const [lines, setLines] = useState<Line[]>([]);
  const [text, setText] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [failedText, setFailedText] = useState("");
  const [blocked, setBlocked] = useState(false);
  const [previewOn, setPreviewOn] = useState(true);
  const [checked, setChecked] = useState(false);
  const [gate, setGate] = useState<"" | "notChecked" | "approved" | "changes">("");
  const [rating, setRating] = useState(RATINGS[0]);
  const [feedback, setFeedback] = useState("");
  const [feedbackStatus, setFeedbackStatus] = useState<"" | "saved" | "failed">("");
  // Send works only once the page runs its script: before that the form would only reload the page.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  async function send(request: string) {
    if (!request.trim() || waiting) return;
    setWaiting(true);
    setBlocked(false);
    setFailedText("");
    setGate("");
    setLines((l) => [...l.filter((x) => x.role !== "problem"), { role: "you", text: request }, { role: "assistant", text: "" }]);
    let answer: StudioAnswer = { status: "unavailable", reason: "ai-down" };
    try {
      const res = await postJson("/studio/api/generate", { kind, text: request, draftId: draft?.id });
      if (res.ok) answer = (await res.json()) as StudioAnswer;
    } catch {
      // kept as unavailable
    }
    if (answer.status === "answered") {
      setLines((l) => [...l.slice(0, -1), { role: "assistant", text: answer.reply }]);
      setDraft(answer.draft);
      setChecked(false);
      setFeedbackStatus("");
      setText("");
    } else if (answer.status === "blocked") {
      setLines((l) => l.slice(0, -2));
      setBlocked(true);
    } else if (answer.status === "empty") {
      setLines((l) => l.slice(0, -2));
    } else {
      setLines((l) => [...l.slice(0, -1), { role: "problem", text: answer.status === "unusable" ? words.unusable : words.couldNot }]);
      setFailedText(request);
    }
    setWaiting(false);
  }

  /** New draft: the open draft stays as it is (approved ones in the list); the page starts afresh, with Make open. */
  function newDraft() {
    setDraft(null);
    setLines([]);
    setText("");
    setFailedText("");
    setBlocked(false);
    setChecked(false);
    setGate("");
    setFeedback("");
    setFeedbackStatus("");
    setPreviewOn(true);
    // A reopened draft is in the address (?draft=): a reload should not bring it back.
    if (window.location.search) window.history.replaceState(null, "", window.location.pathname);
  }

  async function approve() {
    if (!draft) return;
    const res = await postJson("/studio/api/approve", { draftId: draft.id, checked }).catch(() => undefined);
    if (res?.ok) {
      setDraft({ ...draft, approved: true });
      setGate("approved");
    } else setGate("notChecked");
  }

  async function sendFeedback() {
    if (!draft) return;
    const res = await postJson("/studio/api/feedback", { draftId: draft.id, rating, text: feedback }).catch(() => undefined);
    setFeedbackStatus(res?.ok ? "saved" : "failed");
    if (res?.ok) setFeedback("");
  }

  const doc = draft && !draft.exercise && simulationDocument({ code: draft.code, adjustable: draft.adjustable });

  return (
    <div className="builder">
      <div className="page-head">
        <h1>{words.heading}</h1>
        <label className="field inline">
          {words.make}
          <select className="select" value={kind} disabled={!!draft} onChange={(e) => setKind(e.target.value)}>
            {KINDS.map((k, i) => <option key={k} value={k}>{words.kinds[i] ?? k}</option>)}
          </select>
        </label>
        {(draft || lines.length > 0) && <button type="button" className="btn" onClick={newDraft} disabled={waiting}>{words.newDraft}</button>}
      </div>
      <div className="builder-cols">
        <div className="builder-side">
          <section className="panel" aria-labelledby="studio-chat-h">
            <h2 id="studio-chat-h">{words.assistant}</h2>
            <p className="muted">{words.aiNote}</p>
            <div role="log" aria-label={words.conversation} aria-live="polite" className="chat">
              {lines.length === 0 && <p className="muted">{words.noConversation}</p>}
              {lines.map((l, i) => (
                <p key={i} className={`chat-line ${l.role}`}>
                  {l.role !== "problem" && <strong>{l.role === "you" ? words.you : words.assistant}: </strong>}
                  {l.text || (l.role === "assistant" ? words.thinking : "")}
                  {l.role === "problem" && failedText && <button type="button" className="btn ghost small" onClick={() => send(failedText)}>{words.retry}</button>}
                </p>
              ))}
            </div>
            {blocked && <p role="alert" className="alert warning">{words.blocked}</p>}
            <form onSubmit={(e) => { e.preventDefault(); void send(text); }} className="send-line">
              <label className="field">{words.message}
                <input type="text" value={text} onChange={(e) => setText(e.target.value)} placeholder={words.placeholder} />
              </label>
              <button type="submit" className="btn primary" disabled={waiting || !ready}>{words.send}</button>
            </form>
          </section>
        </div>
        <div className="builder-main">
          <section className="panel" aria-labelledby="studio-preview-h">
            <div className="page-head tight">
              <h2 id="studio-preview-h">{words.preview}</h2>
              {draft && <span className={`badge ${draft.approved ? "ok" : "warn"}`}>{draft.approved ? words.approvedBadge : words.draftBadge}</span>}
              <span className="spacer" />
              <label className="check">
                <input type="checkbox" role="switch" checked={previewOn} onChange={(e) => setPreviewOn(e.target.checked)} />
                {words.studentPreview}
              </label>
            </div>
            {!draft ? <p className="muted">{words.nothingYet}</p>
              : !previewOn ? null
              : draft.exercise ? <StudioExerciseTry key={`${draft.id}:${draft.updatedAt}`} draftId={draft.id} exercise={draft.exercise} code={draft.code} words={words.tryIt} />
              : doc && <SimulationFrame key={`${draft.id}:${doc}`} doc={doc} adjustable={draft.adjustable} words={words.frame} controls />}
            <p className="muted">{words.previewNote}</p>
          </section>
          {draft && (
            <section className="panel" aria-labelledby="studio-gate-h">
              <h2 id="studio-gate-h">{words.reviewGate}</h2>
              <label className="check">
                <input type="checkbox" checked={checked} onChange={(e) => { setChecked(e.target.checked); setGate(""); }} />
                {words.checked}
              </label>
              <div className="actions right">
                <button type="button" className="btn ghost" onClick={() => setGate("changes")}>{words.askForChanges}</button>
                <button type="button" className="btn primary" onClick={approve}>{words.approve}</button>
              </div>
              {gate === "notChecked" && <p role="alert" className="alert warning">{words.notChecked}</p>}
              {gate === "approved" && <p role="status" className="alert info">{words.approved}</p>}
              {gate === "changes" && <p role="status" className="alert info">{words.changesHint}</p>}
              <p className="muted">{words.gateRule}</p>
            </section>
          )}
          {draft && (
            <section className="panel" aria-labelledby="studio-feedback-h">
              <h2 id="studio-feedback-h">{words.feedback}</h2>
              <form className="form" onSubmit={(e) => { e.preventDefault(); void sendFeedback(); }}>
                <label className="field">{words.useful}
                  <select className="select" value={rating} onChange={(e) => setRating(e.target.value)}>
                    {RATINGS.map((r, i) => <option key={r} value={r}>{words.ratings[i] ?? r}</option>)}
                  </select>
                </label>
                <label className="field">{words.whatChange}
                  <textarea value={feedback} onChange={(e) => setFeedback(e.target.value)} />
                </label>
                <button type="submit" className="btn" disabled={!ready}>{words.sendFeedback}</button>
              </form>
              {feedbackStatus === "saved" && <p role="status" className="alert info">{words.feedbackSaved}</p>}
              {feedbackStatus === "failed" && <p role="alert" className="alert error">{words.feedbackFailed}</p>}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
