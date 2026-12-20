/**
 * Check mode lets the factory see the page shown when the shared layout fails (app/global-error.tsx):
 * the proxy stamps this header on a request for CHECK_LAYOUT_FAILS_PATH, in check mode only, and
 * removes it from every other request, so a client can never set it.
 */
export const LAYOUT_FAILS_HEADER = "x-check-layout-fails";
export const CHECK_LAYOUT_FAILS_PATH = "/__check/global-error";

export function markLayoutFailure(headers: Headers, pathname: string, checkMode: boolean) {
  headers.delete(LAYOUT_FAILS_HEADER);
  if (checkMode && pathname === CHECK_LAYOUT_FAILS_PATH) headers.set(LAYOUT_FAILS_HEADER, "1");
}
