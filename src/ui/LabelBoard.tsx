"use client";
import { useEffect, useRef, useState } from "react";

type Pos = { x: number; y: number } | null;

/**
 * The Student's "label the diagram": drag each label from the list onto the picture. Where each
 * one was dropped goes to the server as hidden fields (x0, y0, …); the spots are not here to be read.
 * The picture is an image (`url`), or (`picture`) a drawing in the locked frame, as the studio's drafts have.
 */
export function LabelBoard({ url, picture, title, labels, hint, listLabel, placedText, notPlacedText, moveText }: { url?: string; picture?: React.ReactNode; title: string; labels: string[]; hint: string; listLabel: string; placedText: string; notPlacedText: string; moveText: string }) {
  const [pos, setPos] = useState<Pos[]>(labels.map(() => null));
  const [drag, setDrag] = useState<{ i: number; at: { x: number; y: number } } | null>(null);
  const board = useRef<HTMLDivElement>(null);
  const toBoard = (e: React.PointerEvent) => {
    const r = board.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height, inside: e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom };
  };
  const start = (i: number) => (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    const { x, y } = toBoard(e);
    setDrag({ i, at: { x, y } });
  };
  const move = (e: React.PointerEvent) => { if (drag) { const { x, y } = toBoard(e); setDrag({ ...drag, at: { x, y } }); } };
  const end = (e: React.PointerEvent) => {
    if (!drag) return;
    const { x, y, inside } = toBoard(e);
    if (inside) setPos((all) => all.map((p, j) => (j === drag.i ? { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) } : p)));
    setDrag(null);
  };
  const shown = (i: number) => pos[i];
  // Keyboard: Enter or Space on a label in the list puts it in the middle of the picture and moves
  // focus to it there; the arrow keys then move it (a small step, or a large one with Shift).
  const [focusPlaced, setFocusPlaced] = useState<number | null>(null);
  const placedRefs = useRef<(HTMLSpanElement | null)[]>([]);
  useEffect(() => {
    if (focusPlaced !== null) { placedRefs.current[focusPlaced]?.focus(); setFocusPlaced(null); }
  }, [focusPlaced]);
  const placeByKey = (i: number) => (e: React.KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    setPos((all) => all.map((p, j) => (j === i ? { x: 0.5, y: 0.5 } : p)));
    setFocusPlaced(i);
  };
  const STEPS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  const moveByKey = (i: number) => (e: React.KeyboardEvent) => {
    const d = STEPS[e.key];
    if (!d) return;
    e.preventDefault();
    const step = e.shiftKey ? 0.1 : 0.01;
    const clamp = (v: number) => Math.round(Math.min(1, Math.max(0, v)) * 10000) / 10000;
    setPos((all) => all.map((p, j) => (j === i && p ? { x: clamp(p.x + d[0] * step), y: clamp(p.y + d[1] * step) } : p)));
  };
  return (
    <div className="label-board">
      <p className="muted">{hint}</p>
      <div className="viz-stage"><div className={`spot-board${picture ? " drawn" : ""}`} ref={board}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {picture ?? <img src={url} alt={title} draggable={false} />}
        {labels.map((l, i) => {
          const p = shown(i);
          return p && <span key={i} ref={(el) => { placedRefs.current[i] = el; }} className="chip placed" role="button" tabIndex={0} aria-label={`${l}: ${placedText}. ${moveText}`} style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, opacity: drag?.i === i ? 0.3 : 1 }}
            onPointerDown={start(i)} onPointerMove={move} onPointerUp={end} onKeyDown={moveByKey(i)}>{l}</span>;
        })}
        {drag && <span className="chip placed" aria-hidden="true" style={{ left: `${drag.at.x * 100}%`, top: `${drag.at.y * 100}%`, pointerEvents: "none" }}>{labels[drag.i]}</span>}
      </div></div>
      <ul className="chips" aria-label={listLabel}>
        {labels.map((l, i) => (
          <li key={i}>
            {pos[i] ? <span className="muted">{l} · {placedText}</span> : (
              <span className="chip" role="button" tabIndex={0} aria-label={`${l}: ${notPlacedText}`} onPointerDown={start(i)} onPointerMove={move} onPointerUp={end} onKeyDown={placeByKey(i)}>{l}</span>
            )}
            <input type="hidden" name={`x${i}`} value={pos[i] ? pos[i]!.x.toFixed(4) : ""} />
            <input type="hidden" name={`y${i}`} value={pos[i] ? pos[i]!.y.toFixed(4) : ""} />
          </li>
        ))}
      </ul>
    </div>
  );
}
