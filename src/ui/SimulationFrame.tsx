"use client";

import { useEffect, useRef, useState } from "react";
import { FRAME_SANDBOX, HEARTBEAT_MS, REPORT_MAX, START_MS, STALL_MS, type Adjustable } from "../simulation";

/** Each setting at the value it starts with. */
const startValues = (adjustable: Adjustable[]): Record<string, number> => Object.fromEntries(adjustable.map((a) => [a.id, a.value]));

type Words = { loading: string; failed: string; title: string; settings: string; result: string; needsScripts: string; play?: string; pause?: string; reset?: string };

/**
 * A Simulation shown in its locked frame (see src/simulation.ts for what locks it). The sliders and
 * the result are here, in the page, not in the frame: the page sends slider values in, and shows the
 * short text result the frame sends out, as plain text. Only messages from this frame count.
 * A frame that does not start, or goes quiet (frozen, or navigated away), is taken out of the page
 * and the failure is said; nothing else on the page depends on it. While the tab is hidden its timers
 * are throttled, so silence then is not counted.
 */
export function SimulationFrame({ doc, adjustable, words, controls = false, bare = false }: { doc: string; adjustable: Adjustable[]; words: Words; controls?: boolean; bare?: boolean }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [mounted, setMounted] = useState(false);
  const [failed, setFailed] = useState(false);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState("");
  const [values, setValues] = useState(() => startValues(adjustable));
  const [run, setRun] = useState(0);
  const [paused, setPaused] = useState(false);
  const lastSeen = useRef(0);
  const started = useRef(false);

  // The frame is made after the page has hydrated, so the listener is there before it can speak.
  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!mounted || failed) return;
    const begun = Date.now();
    lastSeen.current = begun;
    const onMessage = (e: MessageEvent) => {
      if (!frame.current || e.source !== frame.current.contentWindow) return;
      const m = e.data as { type?: unknown; text?: unknown } | null;
      lastSeen.current = Date.now();
      if (m?.type === "error") {
        setFailed(true); // the code did not run (it has an error): same as a frame that could not load
        setRunning(false);
      } else if (m?.type === "ready") {
        started.current = true;
        setRunning(true);
      } else if (m?.type === "report" && typeof m.text === "string") setResult(m.text.slice(0, REPORT_MAX));
    };
    window.addEventListener("message", onMessage);
    // A hidden tab's timers are throttled (to once a minute after a while), the frame's heartbeat with
    // them: silence while hidden says nothing. The watch rests then, and starts afresh on return.
    const onVisible = () => {
      if (!document.hidden) lastSeen.current = Date.now();
    };
    document.addEventListener("visibilitychange", onVisible);
    const watch = setInterval(() => {
      if (document.hidden) return;
      const quiet = Date.now() - lastSeen.current;
      if (quiet > (started.current ? STALL_MS : START_MS)) {
        setFailed(true); // the frame is removed with it: the code stops running
        setRunning(false);
      }
    }, HEARTBEAT_MS);
    return () => {
      window.removeEventListener("message", onMessage);
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(watch);
    };
  }, [mounted, failed, run]);

  const pause = (on: boolean) => {
    setPaused(on);
    frame.current?.contentWindow?.postMessage({ type: on ? "pause" : "play" }, "*");
  };
  const reset = () => {
    started.current = false;
    setRunning(false);
    setPaused(false);
    setResult("");
    setValues(startValues(adjustable));
    setFailed(false);
    setRun((n) => n + 1);
  };

  const send = (next: Record<string, number>) => frame.current?.contentWindow?.postMessage({ type: "settings", values: next }, "*");

  // Bare: the picture alone (an exercise's drawing in the studio), with no stage, sliders or result line.
  if (bare) return failed
    ? <p role="alert" className="alert warning">{words.failed}</p>
    : mounted ? <iframe ref={frame} title={words.title} sandbox={FRAME_SANDBOX} srcDoc={doc} referrerPolicy="no-referrer" allow="" className="sim-frame" /> : <p className="muted">{words.loading}</p>;

  return (
    <div className="sim">
      {failed ? (
        <p role="alert" className="alert warning">{words.failed}</p>
      ) : (
        <div className="sim-stage">
          {mounted ? (
            <iframe key={run} ref={frame} title={words.title} sandbox={FRAME_SANDBOX} srcDoc={doc} referrerPolicy="no-referrer" allow="" className="sim-frame" />
          ) : (
            <p className="muted">{words.loading}</p>
          )}
          <noscript><p className="muted">{words.needsScripts}</p></noscript>
          {mounted && !running && <p className="muted" role="status">{words.loading}</p>}
        </div>
      )}
      {controls && (
        <div className="actions sim-controls">
          <button type="button" className="btn primary" disabled={failed || !paused} onClick={() => pause(false)}>{words.play}</button>
          <button type="button" className="btn ghost" disabled={failed || paused} onClick={() => pause(true)}>{words.pause}</button>
          <button type="button" className="btn ghost" onClick={reset}>{words.reset}</button>
        </div>
      )}
      {adjustable.length > 0 && (
        <fieldset className="sim-settings" disabled={failed}>
          <legend>{words.settings}</legend>
          {adjustable.map((a) => (
            <label key={a.id} className="field sim-slider">
              <span>{a.label}: <output>{values[a.id]}</output></span>
              <input
                type="range" min={a.min} max={a.max} step={a.step} value={values[a.id]}
                onChange={(e) => {
                  const next = { ...values, [a.id]: Number(e.target.value) };
                  setValues(next);
                  send(next);
                }}
              />
            </label>
          ))}
        </fieldset>
      )}
      <p className="sim-result" aria-live="polite"><span className="muted">{words.result}: </span><span data-testid="simulation-result">{result}</span></p>
    </div>
  );
}
