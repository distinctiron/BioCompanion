"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import type { AskResult } from "@/assistant";
import { MAX_MESSAGE_LENGTH } from "@/assistant-limits";

/** The words the modal shows, in the chosen language. */
export type AssistantWords = {
  assistant: string; intro: string; aiNote: string; message: string; firstPlaceholder: string; followUpPlaceholder: string;
  send: string; close: string; you: string; reply: string; thinking: string; seeAll: string; couldNot: string; retry: string;
  blocked: Record<string, string>; limit: string; busy: string; paused: string;
};

type Line = { role: "user" | "assistant"; text: string };
type Problem = { kind: "blocked" | "limit" | "busy" | "paused"; category?: string } | { kind: "unavailable" };
/** A line of the stream the server sends: pieces of the answer, a restart, then the outcome (with the same `status` as an AskResult). */
type StreamLine = { type: "chunk"; text: string } | { type: "restart" } | (AskResult & { type: AskResult["status"] });
const UNAVAILABLE: AskResult = { status: "unavailable", reason: "ai-down" };

/**
 * The Assistant: pinned at the bottom of the left panel, and opening as a modal over the page.
 * The answer streams in. A message the Guard blocks leaves its text in the field and adds nothing
 * to the chat; when the AI cannot answer, the question stays in the chat with a Retry button.
 * An address with `?assistant=1` opens the modal over its page; with `?ask=…` too, the question is
 * typed in, and (only when `demo`, in check mode) sent, so a page can be shown with the modal in each state.
 */
export function AssistantModal({ words, demo = false }: { words: AssistantWords; demo?: boolean }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [pageName, setPageName] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [draft, setDraft] = useState("");
  const [conversationId, setConversationId] = useState<string>();
  const [waiting, setWaiting] = useState(false);
  const [problem, setProblem] = useState<Problem>();
  const input = useRef<HTMLInputElement>(null);
  const launcher = useRef<HTMLButtonElement>(null);

  const fromAddress = useRef(false);
  useEffect(() => {
    if (fromAddress.current) return;
    fromAddress.current = true;
    const query = new URLSearchParams(window.location.search);
    if (!query.has("assistant")) return;
    openModal();
    const ask = query.get("ask")?.slice(0, MAX_MESSAGE_LENGTH);
    if (!ask) return;
    setDraft(ask);
    if (demo) void send(ask, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (open) input.current?.focus();
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function openModal() {
    setPageName(document.querySelector("main h1")?.textContent?.trim() ?? words.assistant);
    setOpen(true);
  }
  function close() {
    setOpen(false);
    launcher.current?.focus();
  }

  /** Sends `text` as the next message; `retrying` when its question is already in the chat. */
  async function send(text: string, retrying: boolean) {
    if (!text.trim() || waiting) return;
    setProblem(undefined);
    setWaiting(true);
    const base = retrying ? lines : [...lines, { role: "user" as const, text }];
    setLines([...base, { role: "assistant", text: "" }]);
    if (!retrying) setDraft("");
    const show = (answer: string) => setLines([...base, { role: "assistant", text: answer }]);
    let answer = "";
    let last: AskResult = UNAVAILABLE;
    try {
      const res = await fetch("/api/assistant", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text, path, conversationId }) });
      if (!res.ok || !res.body) throw new Error("no stream");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      for (;;) {
        const { done, value } = await reader.read();
        buffer += decoder.decode(value, { stream: !done });
        const parts = buffer.split("\n");
        buffer = done ? "" : parts.pop()!;
        for (const part of parts.filter(Boolean)) {
          const line: StreamLine = JSON.parse(part);
          if (line.type === "chunk") show((answer += line.text));
          else if (line.type === "restart") show((answer = ""));
          else last = line;
        }
        if (done) break;
      }
    } catch {
      last = UNAVAILABLE;
    }
    setWaiting(false);
    if (last.status === "answered") {
      setConversationId(last.conversationId);
      show(last.answer);
      input.current?.focus();
    } else if (last.status === "blocked") {
      // Nothing is added to the chat, and the text goes back into the field to be edited.
      setLines(base.slice(0, retrying ? base.length : -1));
      setDraft(text);
      setProblem({ kind: "blocked", category: last.category });
    } else if (last.status === "limit" || last.status === "busy") {
      setLines(base.slice(0, retrying ? base.length : -1));
      if (!retrying) setDraft(text);
      setProblem({ kind: last.status });
    } else if (last.status === "unavailable" && last.reason === "spending-limit") {
      setLines(base);
      setProblem({ kind: "paused" });
    } else {
      // The question stays in the chat, with Retry.
      setLines(base);
      setProblem({ kind: "unavailable" });
    }
  }

  const message =
    problem?.kind === "blocked" ? words.blocked[problem.category ?? "personal"] ?? words.blocked.personal
    : problem?.kind === "limit" ? words.limit
    : problem?.kind === "busy" ? words.busy
    : problem?.kind === "paused" ? words.paused
    : undefined;
  const lastQuestion = [...lines].reverse().find((l) => l.role === "user")?.text ?? "";

  return (
    <>
      <button ref={launcher} type="button" className="assistant-launcher btn primary" aria-haspopup="dialog" onClick={openModal}>
        {words.assistant}
      </button>
      {open && (
        <div className="modal-backdrop" onClick={close}>
          <div className="modal-card card" role="dialog" aria-modal="true" aria-label={words.assistant} onClick={(e) => e.stopPropagation()}>
            <div className="row modal-head">
              <span className="badge info">{pageName}</span>
              <span className="spacer" />
              <button type="button" className="btn ghost small" aria-label={words.close} onClick={close}>×</button>
            </div>
            <p>{words.intro}</p>
            <p className="muted small-print">{words.aiNote}</p>
            {lines.length > 0 && (
              <ul className="chat" aria-live="polite" aria-label={words.assistant}>
                {lines.map((l, i) => (
                  <li key={i} className={`chat-line ${l.role}`}>
                    <strong>{l.role === "user" ? words.you : words.reply}</strong>
                    <span>{l.text || (waiting && i === lines.length - 1 ? words.thinking : "")}</span>
                  </li>
                ))}
              </ul>
            )}
            {problem?.kind === "unavailable" && (
              <div className="alert error" role="alert">
                <div><strong>{words.couldNot}</strong></div>
                <button type="button" className="btn primary small" disabled={waiting} onClick={() => send(lastQuestion, true)}>{words.retry}</button>
              </div>
            )}
            {message && <div className="alert warning" role="alert"><p>{message}</p></div>}
            <form className="row send-row" onSubmit={(e) => { e.preventDefault(); void send(draft, false); }}>
              <label className="field grow">
                <span className="visually-hidden">{words.message}</span>
                <input ref={input} value={draft} maxLength={MAX_MESSAGE_LENGTH} aria-label={words.message} placeholder={lines.length ? words.followUpPlaceholder : words.firstPlaceholder} onChange={(e) => setDraft(e.target.value)} />
              </label>
              <button type="submit" className="btn primary" disabled={waiting || !draft.trim()}>{words.send}</button>
            </form>
            {conversationId && <Link href="/questions" className="link" prefetch={false}>{words.seeAll}</Link>}
            <div className="row right">
              <button type="button" className="btn ghost" onClick={close}>{words.close}</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
