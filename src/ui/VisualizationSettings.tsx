"use client";
import { useState } from "react";
import { PointingStage } from "./PointingStage";

type Area = { x: number; y: number; w: number; h: number };
type Choice = { id: string; title: string; kind: "model" | "image" | "video"; url: string };

/** ExerciseEditor, Visualization-based: pick the Visualization, then mark the right area on an image or 3D model. */
export function VisualizationSettings(props: {
  choices: Choice[];
  initial: string;
  initialArea: Area | null;
  labels: { visualization: string; choose: string; videoNote: string; none: string; surface: string; marked: string; notMarked: string; clear: string; clicked: string; notClicked: string; modelHint: string };
}) {
  const [id, setId] = useState(props.initial);
  const viz = props.choices.find((c) => c.id === id);
  const { labels } = props;
  return (
    <div className="form">
      <label className="field">{labels.visualization}
        <select name="visualization" value={id} onChange={(e) => setId(e.target.value)}>
          <option value="">{labels.choose}</option>
          {props.choices.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
        </select>
      </label>
      {props.choices.length === 0 && <p className="muted">{labels.none}</p>}
      {viz && <PointingStage key={viz.id} viz={viz} mode="area" initialArea={viz.id === props.initial ? props.initialArea : null} labels={labels} />}
      {viz?.kind === "video" && <p className="muted">{labels.videoNote}</p>}
    </div>
  );
}
