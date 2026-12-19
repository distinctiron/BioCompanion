import { inFactoryEnv } from "../settings";

/**
 * The factory's overlay script, loaded at the end of every page in check mode or on a preview with a pass key.
 * `always` is for a page that has already decided this itself (the client-side error page).
 */
export function FactoryScript({ always = false }: { always?: boolean }) {
  return always || inFactoryEnv() ? <script src="/__factory/overlay.js" defer></script> : null;
}
