/** Where the app serves the factory's script (src/factory/overlay.ts), and where every page loads it from. */
export const FACTORY_SCRIPT_SRC = "/__factory/overlay.js";

type Ask = (url: string, init?: { method?: string }) => Promise<{ ok: boolean }>;

/**
 * Whether the app serves the factory's script: it does inside the factory only (check mode, or a preview
 * with a pass key), and answers 404 anywhere else. The browser cannot read the environment, so it asks.
 */
export async function factoryScriptIsServed(ask: Ask): Promise<boolean> {
  try {
    return (await ask(FACTORY_SCRIPT_SRC, { method: "HEAD" })).ok;
  } catch {
    return false;
  }
}
