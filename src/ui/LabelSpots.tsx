"use client";
import { useState } from "react";

type Img = { id: string; title: string; url: string };
type Spot = { text: string; x: string; y: string };
export type LabelSpotsText = { vizField: string; labelN: string; addLabel: string; markSpotFor: string; spotMarkedFor: string; spotNotMarked: string; markingLabel: string; removeLabel: string; noImages: string };

/**
 * The Teacher's "label the diagram" settings: pick an image, write the labels, and for each
 * choose "Mark spot" and click the image where it belongs. The spots go to the server as
 * shares of the picture (0 to 1); a Student is never given them.
 */
export function LabelSpots({ images, vizId, labels, text }: { images: Img[]; vizId: string; labels: Spot[]; text: LabelSpotsText }) {
  const [viz, setViz] = useState(vizId && images.some((i) => i.id === vizId) ? vizId : images[0]?.id ?? "");
  const [spots, setSpots] = useState<Spot[]>(labels.length ? labels : [{ text: "", x: "", y: "" }]);
  const [marking, setMarking] = useState<number | null>(null);
  const image = images.find((i) => i.id === viz);
  const set = (i: number, patch: Partial<Spot>) => setSpots((all) => all.map((s, j) => (j === i ? { ...s, ...patch } : s)));
  if (!images.length) return <p className="muted">{text.noImages}</p>;
  return (
    <div className="form">
      <label className="field">{text.vizField}
        <select name="vizId" value={viz} onChange={(e) => { setViz(e.target.value); setSpots((all) => all.map((s) => ({ ...s, x: "", y: "" }))); }}>
          {images.map((i) => <option key={i.id} value={i.id}>{i.title}</option>)}
        </select>
      </label>
      {spots.map((s, i) => (
        <div key={i} className="label-row">
          <label className="field">{text.labelN} {i + 1}<input name="labelText" value={s.text} onChange={(e) => set(i, { text: e.target.value })} /></label>
          <input type="hidden" name="labelX" value={s.x} />
          <input type="hidden" name="labelY" value={s.y} />
          <button type="button" className={`btn ghost small${marking === i ? " active" : ""}`} aria-pressed={marking === i} onClick={() => setMarking(marking === i ? null : i)}>{text.markSpotFor} {i + 1}</button>
          <span className={`badge ${s.x ? "ok" : "warn"}`}>{s.x ? text.spotMarkedFor : text.spotNotMarked}</span>
          {spots.length > 1 && <button type="button" className="btn ghost small" onClick={() => { setSpots((all) => all.filter((_, j) => j !== i)); setMarking(null); }}>{text.removeLabel} {i + 1}</button>}
        </div>
      ))}
      <div className="actions"><button type="button" className="btn ghost small" onClick={() => setSpots((all) => [...all, { text: "", x: "", y: "" }])}>{text.addLabel}</button></div>
      {marking !== null && <p role="status" className="muted">{text.markingLabel} {marking + 1}</p>}
      {image && (
        <div className="viz-stage"><div className={`spot-board${marking !== null ? " marking" : ""}`}
          onClick={(e) => {
            if (marking === null) return;
            const r = e.currentTarget.getBoundingClientRect();
            set(marking, { x: ((e.clientX - r.left) / r.width).toFixed(4), y: ((e.clientY - r.top) / r.height).toFixed(4) });
            setMarking(null);
          }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image.url} alt={image.title} draggable={false} />
          {spots.map((s, i) => s.x && <span key={i} className="spot" style={{ left: `${Number(s.x) * 100}%`, top: `${Number(s.y) * 100}%` }} aria-label={`${text.labelN} ${i + 1}`}>{i + 1}</span>)}
        </div></div>
      )}
    </div>
  );
}
