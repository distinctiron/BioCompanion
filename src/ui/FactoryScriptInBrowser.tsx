"use client";
import { useEffect } from "react";
import { FACTORY_SCRIPT_SRC, factoryScriptIsServed } from "../factory/overlay-script";

/**
 * The factory's script for a page the browser renders alone (app/global-error.tsx: when the shared layout
 * fails the server sends an empty shell, so src/ui/FactoryScript.tsx never runs for it). Inside the factory
 * it is added at the end of <body>, as on every other page; outside it nothing is added.
 */
export function FactoryScriptInBrowser() {
  useEffect(() => {
    let left = false;
    void factoryScriptIsServed((url, init) => fetch(url, init)).then((served) => {
      if (left || !served || document.querySelector(`script[src="${FACTORY_SCRIPT_SRC}"]`)) return;
      // Made by hand: a <script> React renders in the browser is never run.
      const script = document.createElement("script");
      script.src = FACTORY_SCRIPT_SRC;
      script.defer = true;
      document.body.appendChild(script);
    });
    return () => {
      left = true;
    };
  }, []);
  return null;
}
