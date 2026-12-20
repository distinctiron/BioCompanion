"use client";
import { useState } from "react";
import { postJson } from "./post-json";

export type InsightWords = {
  heading: string; you: string; reply: string; thinking: string; message: string; placeholder: string; send: string;
  aiNote: string; couldNot: string; paused: string; blocked: string; quick: { label: string; text: string }[];
};
type Line = { who: "you" | "reply"; text: string };

/** The curriculum assistant's chat on QuestionQueue. Its answers are shown as plain text. */
export function CurriculumInsights({ words, subjectId }: { words: InsightWords; subjectId?: string }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [draft, setDraft] = useState("");
  const [waiting, setWaiting] = useState(false);

  async function send(text: string) {
    if (!text.trim() || waiting) return;
    setWaiting(true);
    setDraft("");
    setLines((l) => [...l, { who: "you", text }]);
    let answer = words.couldNot;
    try {
      const res = await postJson("/api/curriculum/insights", { text, subject: subjectId });
      const body = await res.json();
      if (body.status === "answered") answer = body.answer;
      else if (body.status === "blocked") answer = words.blocked;
      else if (body.status === "unavailable" && body.reason === "spending-limit") answer = words.paused;
    } catch {
      /* the "could not answer" line stands */
    }
    setLines((l) => [...l, { who: "reply", text: answer }]);
    setWaiting(false);
  }

  return (
    <section className="panel insights" aria-label={words.heading}>
      <h2>{words.heading}</h2>
      <p className="muted">{words.aiNote}</p>
      <ul className="rows" aria-label={words.heading} aria-live="polite">
        {lines.map((l, i) => (
          <li key={i} className="row-item"><strong>{l.who === "you" ? words.you : words.reply}</strong><span className="insight-text">{l.text}</span></li>
        ))}
        {waiting && <li className="row-item muted">{words.thinking}</li>}
      </ul>
      <div className="row">
        {words.quick.map((q) => <button key={q.label} type="button" className="btn ghost" disabled={waiting} onClick={() => send(q.text)}>{q.label}</button>)}
      </div>
      <form className="row end" onSubmit={(e) => { e.preventDefault(); send(draft); }}>
        <label className="field grow">{words.message}
          <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={words.placeholder} maxLength={1000} />
        </label>
        <button type="submit" className="btn primary" disabled={waiting}>{words.send}</button>
      </form>
    </section>
  );
}
