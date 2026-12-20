import { inFactoryEnv } from "../settings";
import { FACTORY_SCRIPT_SRC } from "../factory/overlay-script";

/**
 * The factory's overlay script, loaded at the end of every page the server renders, in check mode or on a
 * preview with a pass key. The one page the browser renders alone has src/ui/FactoryScriptInBrowser.tsx.
 */
export function FactoryScript() {
  return inFactoryEnv() ? <script src={FACTORY_SCRIPT_SRC} defer></script> : null;
}
