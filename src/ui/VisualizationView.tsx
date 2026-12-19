import { ModelViewer } from "./ModelViewer";
import type { Visualization } from "../media";
import type { Labels } from "../i18n/labels";

/** One Visualization shown: an image, a video with controls, or a 3D model that turns and zooms. */
export function VisualizationView({ viz, url, t }: { viz: Visualization; url: string; t: Labels }) {
  return (
    <div className="viz-stage">
      {viz.kind === "image" && /* eslint-disable-next-line @next/next/no-img-element */ <img src={url} alt={viz.title} />}
      {viz.kind === "video" && <video src={url} controls preload="metadata" aria-label={viz.title} />}
      {viz.kind === "model" && (
        <>
          <ModelViewer src={url} label={viz.title} />
          <p className="muted">{t.modelHint}</p>
        </>
      )}
    </div>
  );
}
