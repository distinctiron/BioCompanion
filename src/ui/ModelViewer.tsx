"use client";
import { createElement, useEffect } from "react";

/** A 3D model the viewer turns (drag) and zooms (scroll or pinch); with turn false it stays in its starting view. */
export function ModelViewer({ src, label, turn = true }: { src: string; label: string; turn?: boolean }) {
  useEffect(() => {
    void import("@google/model-viewer");
  }, []);
  return createElement("model-viewer", { src, alt: label, ...(turn ? { "camera-controls": "", "touch-action": "pan-y" } : {}), "aria-label": label });
}
