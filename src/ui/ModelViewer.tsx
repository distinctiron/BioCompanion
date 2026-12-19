"use client";
import { createElement, useEffect } from "react";

/** A 3D model the Student turns (drag) and zooms (scroll or pinch). */
export function ModelViewer({ src, label }: { src: string; label: string }) {
  useEffect(() => {
    void import("@google/model-viewer");
  }, []);
  return createElement("model-viewer", { src, alt: label, "camera-controls": "", "touch-action": "pan-y", "aria-label": label });
}
