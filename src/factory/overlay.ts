import { readFile } from "node:fs/promises";
import path from "node:path";
import { inFactoryEnv } from "../settings";
import { notFound } from "../app-context";

/** GET /__factory/overlay.js: the factory's own script, served only in check mode or on a preview with a pass key. */
export async function factoryOverlay(): Promise<Response> {
  if (!inFactoryEnv()) return notFound();
  const js = await readFile(path.join(process.cwd(), "factory", "overlay.js"), "utf8");
  return new Response(js, { headers: { "content-type": "text/javascript; charset=utf-8", "cache-control": "no-store" } });
}
