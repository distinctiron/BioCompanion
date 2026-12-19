import { inFactoryEnv } from "../settings";

/** The factory's overlay script, loaded at the end of every page in check mode or on a preview with a pass key. */
export function FactoryScript() {
  return inFactoryEnv() ? <script src="/__factory/overlay.js" defer></script> : null;
}
