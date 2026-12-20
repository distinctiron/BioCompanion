import { NextResponse, type NextRequest } from "next/server";
import { checkModeEnv, inFactoryEnv } from "./src/settings";
import { exampleAddress } from "./src/check/example";
import { REQUEST_ORIGIN_HEADER } from "./src/request-origin";
import { markLayoutFailure } from "./src/check/layout-fails";

/**
 * The headers the app sees for a request: the client's, with the request's own address stamped
 * over anything the client sent under that name (see src/request-origin.ts).
 */
export function requestHeaders(req: NextRequest): Headers {
  const headers = new Headers(req.headers);
  headers.set(REQUEST_ORIGIN_HEADER, new URL(req.url).origin);
  markLayoutFailure(headers, req.nextUrl.pathname, checkModeEnv());
  return headers;
}

/**
 * Every request passes here. Framing: inside the factory (check mode, or a preview with a pass key)
 * the app may be shown in a frame on another site; otherwise only this app may frame its pages.
 * In check mode a catalog page's address with its route's placeholders left in shows the seeded example,
 * and so does the Exercise page asked for by itself (/exercises/[id]).
 */
export function proxy(req: NextRequest) {
  const request = { headers: requestHeaders(req) };
  const example = exampleAddress(req.nextUrl.pathname, checkModeEnv());
  const res = example
    ? NextResponse.rewrite(Object.assign(req.nextUrl.clone(), { pathname: example }), { request })
    : NextResponse.next({ request });
  if (!inFactoryEnv()) {
    res.headers.set("X-Frame-Options", "SAMEORIGIN");
    res.headers.set("Content-Security-Policy", "frame-ancestors 'self'");
  }
  return res;
}

export const config = { matcher: "/:path*" };
