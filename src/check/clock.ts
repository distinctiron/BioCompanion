export { checkClock } from "./mail-and-clock";

const state = globalThis as unknown as { __checkClockAheadMs?: number };

/** The Visualization library's time in check mode: the real time, moved ahead by /__check/clock?ahead=. */
export function checkNow(): number {
  return Date.now() + (state.__checkClockAheadMs ?? 0);
}

/** Sets the Visualization library's check clock this many minutes ahead of the real time (0 puts it back). */
export function setCheckAhead(minutes: number) {
  state.__checkClockAheadMs = minutes * 60_000;
}
