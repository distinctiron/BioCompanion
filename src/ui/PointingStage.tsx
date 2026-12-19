"use client";
import { useRef, useState, type PointerEvent } from "react";
import { ModelViewer } from "./ModelViewer";
import type { Area } from "../exercises";
import type { Kind } from "../media";
/** A Visualization as a page shows it: what it is and the link to its file. */
export type Shown = { id: string; title: string; kind: Kind; url: string };
const clamp = (n: number) => Math.min(1, Math.max(0, n));

/**
 * A Visualization with a surface over an image or 3D model to point at. mode "area": the Teacher
 * drags to mark the right area. mode "click": the Student clicks a spot. Either way the result goes
 * in hidden inputs (areaX/Y/W/H or clickX/Y, as fractions of the picture) of the form it is in.
 * A 3D model that turns (turn) is turned until the person chooses to point: then it goes back to its
 * starting view, the one every area is marked and every spot is clicked in, and the surface lies over it.
 * A video has no surface: it is only played.
 */
export function PointingStage(props: {
  viz: Shown;
  mode: "area" | "click";
  turn: boolean;
  initialArea?: Area | null;
  labels: { surface: string; marked: string; notMarked: string; clear: string; clicked: string; notClicked: string; modelHint: string; point: string; startView: string };
}) {
  const { viz, mode, labels } = props;
  const turns = viz.kind === "model" && props.turn;
  const [area, setArea] = useState<Area | null>(props.initialArea ?? null);
  const [spot, setSpot] = useState<{ x: number; y: number } | null>(null);
  // While a model is turned, nothing lies over it; each time pointing starts the viewer is made anew, in its starting view.
  const [pointing, setPointing] = useState(!turns);
  const [view, setView] = useState(0);
  const start = useRef<{ x: number; y: number } | null>(null);
  const at = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: clamp((e.clientX - r.left) / r.width), y: clamp((e.clientY - r.top) / r.height) };
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    const p = at(e);
    if (mode === "click") return setSpot(p);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    start.current = p;
    setArea({ ...p, w: 0, h: 0 });
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const s = start.current;
    if (!s) return;
    const p = at(e);
    setArea({ x: Math.min(s.x, p.x), y: Math.min(s.y, p.y), w: Math.abs(p.x - s.x), h: Math.abs(p.y - s.y) });
  };
  const up = () => {
    start.current = null;
    setArea((a) => (a && (a.w < 0.01 || a.h < 0.01) ? null : a));
  };
  const togglePointing = () => {
    if (!pointing) setView((n) => n + 1);
    setPointing(!pointing);
  };
  const pct = (n: number) => `${(n * 100).toFixed(2)}%`;
  return (
    <div className="viz-stage">
      <div className={`mark-stage ${viz.kind}`}>
        {viz.kind === "image" && /* eslint-disable-next-line @next/next/no-img-element */ <img src={viz.url} alt={viz.title} draggable={false} />}
        {viz.kind === "video" && <video src={viz.url} controls preload="metadata" aria-label={viz.title} />}
        {viz.kind === "model" && <ModelViewer key={view} src={viz.url} label={viz.title} turn={turns && !pointing} />}
        {viz.kind !== "video" && pointing && (
          <div className="mark-overlay" role="group" aria-label={labels.surface} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            {mode === "area" && area && <div className="mark-rect" style={{ left: pct(area.x), top: pct(area.y), width: pct(area.w), height: pct(area.h) }} />}
            {mode === "click" && spot && <div className="mark-dot" style={{ left: pct(spot.x), top: pct(spot.y) }} />}
          </div>
        )}
      </div>
      {viz.kind !== "video" && (
        <div className="mark-status">
          {turns && (
            <button type="button" className="btn ghost small" aria-pressed={pointing} onClick={togglePointing}>
              <span aria-hidden="true">⌖ </span>{labels.point}
            </button>
          )}
          <span role="status" className={`badge ${(mode === "area" ? area : spot) ? "ok" : "warn"}`}>
            {mode === "area" ? (area ? labels.marked : labels.notMarked) : spot ? labels.clicked : labels.notClicked}
          </span>
          {mode === "area" && area && <button type="button" className="btn ghost small" onClick={() => setArea(null)}>{labels.clear}</button>}
        </div>
      )}
      {turns && <p className="muted">{pointing ? labels.startView : labels.modelHint}</p>}
      {mode === "area" && (
        <>
          <input type="hidden" name="areaX" value={area ? area.x.toFixed(4) : ""} />
          <input type="hidden" name="areaY" value={area ? area.y.toFixed(4) : ""} />
          <input type="hidden" name="areaW" value={area ? area.w.toFixed(4) : ""} />
          <input type="hidden" name="areaH" value={area ? area.h.toFixed(4) : ""} />
        </>
      )}
      {mode === "click" && (
        <>
          <input type="hidden" name="clickX" value={spot ? spot.x.toFixed(4) : ""} />
          <input type="hidden" name="clickY" value={spot ? spot.y.toFixed(4) : ""} />
        </>
      )}
    </div>
  );
}
