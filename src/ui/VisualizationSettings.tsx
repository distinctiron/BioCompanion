"use client";
import { useState } from "react";
import { PointingStage, type Shown } from "./PointingStage";
import type { Area } from "../exercises";

/**
 * ExerciseEditor, Visualization-based: pick the Visualization, then mark the right area on an image
 * or 3D model; for a 3D model, also whether Students can rotate it.
 */
export function VisualizationSettings(props: {
  choices: Shown[];
  initial: string;
  initialArea: Area | null;
  initialRotate: boolean;
  labels: {
    visualization: string; choose: string; videoNote: string; none: string; rotate: string;
    surface: string; marked: string; notMarked: string; clear: string; clicked: string; notClicked: string; modelHint: string; point: string; startView: string;
  };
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
      {viz?.kind === "model" && (
        <label className="check"><input type="checkbox" name="rotate" value="on" defaultChecked={props.initialRotate} />{labels.rotate}</label>
      )}
      {viz && <PointingStage key={viz.id} viz={viz} mode="area" turn initialArea={viz.id === props.initial ? props.initialArea : null} labels={labels} />}
      {viz?.kind === "video" && <p className="muted">{labels.videoNote}</p>}
    </div>
  );
}
