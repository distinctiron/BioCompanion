"use client";

import Link from "next/link";
import { useState } from "react";
import { simulationDocument, type Adjustable, type SimulationSettings } from "../simulation";
import { finalSimulation, type SimulationAnswer } from "../simulation-assistant";
import { SimulationFrame } from "./SimulationFrame";
import { postJson } from "./post-json";

export type BuilderWords = {
  describe: string; send: string; resend: string; aiNote: string; conversation: string; you: string; assistant: string; thinking: string;
  blocked: string; couldNot: string; unusable: string; previewHeading: string; nothingYet: string; chooseHeading: string; chooseHint: string; canChange: string;
  save: string; saved: string; saveFailed: string; back: string; placeholder: string;
  frame: { loading: string; failed: string; title: string; settings: string; result: string; needsScripts: string };
};
type Line = { role: "you" | "assistant" | "problem"; text: string };
type Stream = { type: string } & Partial<{ text: string; reply: string; simulation: SimulationSettings }>;

/** A streaming reply as the Teacher sees it: the words, never the fenced block with the code in it. */
const wordsOf = (text: string) => text.split("```")[0].trim();

/**
 * SimulationBuilder: the Teacher describes the Simulation in words and asks for changes; the reply streams in,
 * and the Simulation runs in the same locked frame as for Students. There is no code box. A failed request leaves
 * the last working Simulation as it is and the Teacher's words in the field. The Teacher picks which settings
 * Students may change, then saves to the Exercise.
 */
export function SimulationBuilder({ exerciseId, backHref, initial, words }: { exerciseId: string; backHref: string; initial: SimulationSettings | null; words: BuilderWords }) {
  const [lines, setLines] = useState<Line[]>([]);
  const [draft, setDraft] = useState("");
  const [waiting, setWaiting] = useState(false);
  const [blocked, setBlocked] = useState(false);
  const [failedText, setFailedText] = useState("");
  const [built, setBuilt] = useState<{ code: string; candidates: Adjustable[] } | null>(initial && { code: initial.code, candidates: initial.adjustable });
  const [chosen, setChosen] = useState<string[]>(initial?.adjustable.map((a) => a.id) ?? []);
  const [status, setStatus] = useState<"" | "saved" | "failed">("");

  const current = built && finalSimulation({ code: built.code, adjustable: built.candidates }, chosen);

  async function send(text: string) {
    if (!text.trim() || waiting) return;
    setWaiting(true);
    setBlocked(false);
    setFailedText("");
    setStatus("");
    setLines((l) => [...l.filter((x) => x.role !== "problem"), { role: "you", text }, { role: "assistant", text: "" }]);
    const show = (reply: string) => setLines((l) => [...l.slice(0, -1), { role: "assistant", text: reply }]);
    const fail = (problem: string) => setLines((l) => [...l.slice(0, -1), { role: "problem", text: problem }]);
    let streamed = "";
    let outcome: Stream = { type: "unavailable" };
    try {
      const res = await postJson("/api/simulation-assistant", { text, current: built && { code: built.code, adjustable: built.candidates } });
      const reader = res.body?.getReader();
      if (!reader) throw new Error("no stream");
      const decoder = new TextDecoder();
      let pending = "";
      for (;;) {
        const { done, value } = await reader.read();
        pending += decoder.decode(value, { stream: !done });
        const parts = pending.split("\n");
        pending = parts.pop() ?? "";
        for (const part of parts.filter(Boolean)) {
          const line = JSON.parse(part) as Stream;
          if (line.type === "chunk") show(wordsOf((streamed += line.text ?? "")));
          else if (line.type === "restart") show(wordsOf((streamed = "")));
          else outcome = line;
        }
        if (done) break;
      }
    } catch {
      outcome = { type: "unavailable" };
    }
    const status = outcome.type as SimulationAnswer["status"];
    if (status === "answered" && outcome.simulation) {
      show(outcome.reply ?? "");
      setBuilt({ code: outcome.simulation.code, candidates: outcome.simulation.adjustable });
      setChosen(outcome.simulation.adjustable.map((a) => a.id));
      setDraft("");
    } else if (status === "blocked") {
      setLines((l) => l.slice(0, -2));
      setBlocked(true);
    } else {
      fail(status === "unusable" ? words.unusable : words.couldNot);
      setFailedText(text);
    }
    setWaiting(false);
  }

  async function save() {
    if (!current) return;
    const res = await postJson(`/api/catalog/exercises/${exerciseId}/simulation`, current).catch(() => undefined);
    setStatus(res?.ok ? "saved" : "failed");
  }

  return (
    <div className="builder">
      <section className="panel" aria-labelledby="chat-h">
        <h2 id="chat-h">{words.assistant}</h2>
        <p className="muted">{words.aiNote}</p>
        <div role="log" aria-label={words.conversation} aria-live="polite" className="chat">
          {lines.map((l, i) => (
            <p key={i} className={`chat-line ${l.role}`}>
              <strong>{l.role === "you" ? words.you : l.role === "assistant" ? words.assistant : ""}</strong>{l.role === "problem" ? "" : ": "}{l.text || (l.role === "assistant" ? words.thinking : "")}
              {l.role === "problem" && failedText && <button type="button" className="btn ghost small" onClick={() => send(failedText)}>{words.resend}</button>}
            </p>
          ))}
        </div>
        {blocked && <p role="alert" className="alert warning">{words.blocked}</p>}
        <form onSubmit={(e) => { e.preventDefault(); void send(draft); }} className="form">
          <label className="field">{words.describe}
            <textarea value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={words.placeholder} rows={3} />
          </label>
          <div className="actions"><button type="submit" className="btn primary" disabled={waiting}>{words.send}</button></div>
        </form>
      </section>
      <section className="panel" aria-labelledby="preview-h">
        <h2 id="preview-h">{words.previewHeading}</h2>
        {current ? (
          <SimulationFrame key={simulationDocument(current)} doc={simulationDocument(current)} adjustable={current.adjustable} words={words.frame} />
        ) : (
          <p className="muted">{words.nothingYet}</p>
        )}
      </section>
      {built && built.candidates.length > 0 && (
        <section className="panel" aria-labelledby="choose-h">
          <h2 id="choose-h">{words.chooseHeading}</h2>
          <p className="muted">{words.chooseHint}</p>
          {built.candidates.map((a) => (
            <label key={a.id} className="check">
              <input type="checkbox" checked={chosen.includes(a.id)} onChange={(e) => setChosen((c) => (e.target.checked ? [...c, a.id] : c.filter((x) => x !== a.id)))} />
              {words.canChange}: {a.label} ({a.min}–{a.max})
            </label>
          ))}
        </section>
      )}
      <div className="actions">
        <button type="button" className="btn primary" disabled={!current} onClick={save}>{words.save}</button>
        <Link href={backHref} className="btn ghost">{words.back}</Link>
        {status === "saved" && <span role="status" className="badge ok">{words.saved}</span>}
        {status === "failed" && <span role="status" className="alert error">{words.saveFailed}</span>}
      </div>
    </div>
  );
}
