/**
 * The locked frame a Simulation runs in. A Simulation is code the Simulation assistant wrote (or the
 * Teacher pasted), so it is never trusted. Three locks, each enough to stop a different harm:
 *  - the iframe has `sandbox="allow-scripts"` and no `allow-same-origin`: the frame has an origin of
 *    its own, so it cannot read the app's cookie, storage or page, nor navigate the page;
 *  - the frame's Content-Security-Policy blocks every network request (fetch, XHR, WebSocket,
 *    images, fonts, frames, forms), and the code's worker inherits it;
 *  - the code runs in a Web Worker inside the frame, not on the frame's page: a Simulation that
 *    freezes freezes only its worker. The frame notices the silence and stops the worker, and the page
 *    notices the frame's silence and removes the frame (see `src/ui/SimulationFrame.tsx`). Neither
 *    counts silence while the tab is hidden: its timers are throttled then.
 * Only messages cross the edge: the values of the adjustable settings go in; a short text result and
 * a heartbeat come out.
 *
 * The code is JavaScript for a worker, given a global `simulation`:
 *   simulation.canvas             a 480 x 300 OffscreenCanvas (use getContext("2d")) shown in the frame
 *   simulation.settings           the adjustable settings now: { [id]: number }
 *   simulation.onChange(fn)       calls fn(settings) whenever the Student moves a slider
 *   simulation.report(text)       shows a short result (at most REPORT_MAX characters) beside the frame
 * It has no document, no cookie and no page to reach; timers (setInterval, setTimeout) work.
 */

/** One setting the Teacher left adjustable: a slider from `min` to `max`. */
export type Adjustable = { id: string; label: string; min: number; max: number; step: number; value: number };
/** What a Simulation Exercise keeps (in the Exercise's settings): the code and the sliders. */
export type SimulationSettings = { code: string; adjustable: Adjustable[] };

export const CANVAS = { width: 480, height: 300 };
export const CODE_MAX = 60_000;
export const ADJUSTABLE_MAX = 5;
export const REPORT_MAX = 500;
/** The frame says it is alive at least this often (ms); silent for STALL_MS it is stopped. */
export const HEARTBEAT_MS = 300;
export const STALL_MS = 2500;
/** A frame that has not said it started within this long (ms) is stopped too. */
export const START_MS = 5000;

const ID = /^[a-z][a-z0-9_]{0,23}$/;
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** The Simulation's code and sliders from raw values; undefined unless they are usable. */
export function parseSimulation(raw: unknown): SimulationSettings | undefined {
  const r = (raw ?? {}) as Record<string, unknown>;
  const code = typeof r.code === "string" ? r.code : "";
  if (!code.trim() || code.length > CODE_MAX) return undefined;
  const list = Array.isArray(r.adjustable) ? (r.adjustable as Record<string, unknown>[]) : [];
  if (list.length > ADJUSTABLE_MAX) return undefined;
  const adjustable: Adjustable[] = [];
  for (const a of list) {
    const [min, max, step, value] = [a?.min, a?.max, a?.step ?? 1, a?.value].map(Number);
    const id = text(a?.id);
    const label = text(a?.label);
    if (!ID.test(id) || !label || adjustable.some((x) => x.id === id)) return undefined;
    if (![min, max, step, value].every(Number.isFinite) || min >= max || step <= 0 || value < min || value > max) return undefined;
    adjustable.push({ id, label, min, max, step, value });
  }
  return { code, adjustable };
}

/** Escapes JSON for a place inside a <script>: no `</script>` or comment opener can end it early. */
const inScript = (v: unknown) => JSON.stringify(v).replace(/</g, "\\u003c").replace(/\u2028|\u2029/g, " ");

/** The policy of the frame: nothing may be fetched or opened; only the code in the document itself runs. */
export const FRAME_POLICY = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; worker-src blob:; frame-src 'none'; object-src 'none'; form-action 'none'; base-uri 'none'";

/** What the page puts on the iframe: no origin of its own, and only scripts allowed. */
export const FRAME_SANDBOX = "allow-scripts";

/** What runs in the worker before the code: the `simulation` global, the heartbeat, the settings messages. */
const WORKER_PRELUDE = `
var listeners = [], paused = false;
var simulation = { canvas: null, settings: {}, onChange: function (fn) { if (typeof fn === "function") listeners.push(fn); }, report: function (t) { postMessage({ type: "report", text: String(t).slice(0, ${REPORT_MAX}) }); } };
self.onmessage = function (e) {
  var m = e.data;
  if (m.type === "start") { simulation.canvas = m.canvas; simulation.settings = m.settings; run(); }
  else if (m.type === "pause") paused = true;
  else if (m.type === "play") paused = false;
  else if (m.type === "settings") { simulation.settings = m.values; listeners.forEach(function (fn) { try { fn(simulation.settings); } catch (err) {} }); }
};
setInterval(function () { postMessage({ type: "alive" }); }, ${HEARTBEAT_MS});
// While paused, the code's timers and frames do nothing: their callbacks wait for Play.
(function () {
  var every = self.setInterval, after = self.setTimeout, frames = self.requestAnimationFrame;
  self.setInterval = function (fn, ms) { var a = [].slice.call(arguments, 2); return every(function () { if (!paused) fn.apply(null, a); }, ms); };
  self.setTimeout = function (fn, ms) { var a = [].slice.call(arguments, 2); var go = function () { if (paused) after(go, 50); else fn.apply(null, a); }; return after(go, ms); };
  if (frames) self.requestAnimationFrame = function (fn) { var go = function (t) { if (paused) frames(go); else fn(t); }; return frames(go); };
})();
`;

/**
 * The whole document of the frame (for `srcdoc`): the policy first, then the bootstrap, which starts
 * the code in a worker and talks to the page. The code itself is only ever text handed to the worker.
 */
export function simulationDocument(s: SimulationSettings): string {
  const defaults = Object.fromEntries(s.adjustable.map((a) => [a.id, a.value]));
  const bounds = Object.fromEntries(s.adjustable.map((a) => [a.id, [a.min, a.max]]));
  const boot = `(function () {
  var bounds = ${inScript(bounds)}, defaults = ${inScript(defaults)}, code = ${inScript(s.code)}, prelude = ${inScript(WORKER_PRELUDE)};
  var post = function (m) { try { parent.postMessage(m, "*"); } catch (e) {} };
  var canvas = document.getElementById("stage"), seen = Date.now(), worker = null;
  try {
    var source = prelude + "\\nfunction run() {\\n" + code + "\\n}\\n";
    worker = new Worker(URL.createObjectURL(new Blob([source], { type: "text/javascript" })));
    var offscreen = canvas.transferControlToOffscreen();
    worker.postMessage({ type: "start", canvas: offscreen, settings: defaults }, [offscreen]);
  } catch (e) { post({ type: "error" }); return; }
  worker.onerror = function () { post({ type: "error" }); };
  worker.onmessage = function (e) {
    var m = e.data || {};
    if (m.type === "alive") seen = Date.now();
    else if (m.type === "report") post({ type: "report", text: String(m.text).slice(0, ${REPORT_MAX}) });
  };
  window.addEventListener("message", function (e) {
    if (e.source === parent && e.data && (e.data.type === "pause" || e.data.type === "play") && worker) { worker.postMessage({ type: e.data.type }); return; }
    if (e.source !== parent || !e.data || e.data.type !== "settings" || !e.data.values) return;
    var values = {};
    for (var id in bounds) { var v = Number(e.data.values[id]); values[id] = isFinite(v) ? Math.min(bounds[id][1], Math.max(bounds[id][0], v)) : defaults[id]; }
    worker.postMessage({ type: "settings", values: values });
  });
  post({ type: "ready" });
  // A hidden tab's timers are throttled (to once a minute after a while): silence then says nothing,
  // so the stall check rests while hidden and starts afresh on return.
  document.addEventListener("visibilitychange", function () { if (!document.hidden) seen = Date.now(); });
  // Only a worker that is answering earns a heartbeat; a silent one is stopped, and so is the frame.
  setInterval(function () {
    if (!worker) return;
    if (document.hidden || Date.now() - seen < ${STALL_MS}) post({ type: "alive" });
    else if (worker) { worker.terminate(); worker = null; }
  }, ${HEARTBEAT_MS});
})();`;
  return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${FRAME_POLICY}"><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body{margin:0;background:transparent}canvas{display:block;width:100%;height:auto}</style></head><body><canvas id="stage" width="${CANVAS.width}" height="${CANVAS.height}"></canvas><script>${boot}</script></body></html>`;
}

/**
 * What is saved to the Exercise: the settings the Teacher left adjustable, and the other settings held at
 * their value inside the code (the code still reads them from simulation.settings, whatever the frame sends).
 */
export function finalSimulation(s: SimulationSettings, adjustableIds: string[]): SimulationSettings {
  const adjustable = s.adjustable.filter((a) => adjustableIds.includes(a.id));
  const fixed = Object.fromEntries(s.adjustable.filter((a) => !adjustableIds.includes(a.id)).map((a) => [a.id, a.value]));
  if (!Object.keys(fixed).length) return { code: s.code, adjustable };
  const hold = `(function () { var fixed = ${JSON.stringify(fixed)}, own = simulation.settings; Object.defineProperty(simulation, "settings", { get: function () { return Object.assign({}, own, fixed); }, set: function (v) { own = v; } }); })();\n`;
  return { code: hold + s.code, adjustable };
}

/** What a new Simulation Exercise holds until the Teacher has built one: it only says so (and the builder replaces it). */
export const STARTER: SimulationSettings = { code: 'simulation.report("Nothing built yet.");', adjustable: [] };
