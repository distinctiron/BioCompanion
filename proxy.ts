import { NextResponse, type NextRequest } from "next/server";
import { inFactoryEnv } from "./src/settings";
import { REQUEST_ORIGIN_HEADER } from "./src/request-origin";

/**
 * The headers the app sees for a request: the client's, with the request's own address stamped
 * over anything the client sent under that name (see src/request-origin.ts).
 */
export function requestHeaders(req: NextRequest): Headers {
  const headers = new Headers(req.headers);
  headers.set(REQUEST_ORIGIN_HEADER, new URL(req.url).origin);
  return headers;
}

/**
 * Every request passes here. Framing: inside the factory (check mode, or a preview with a pass key)
 * the app may be shown in a frame on another site; otherwise only this app may frame its pages.
 */
export function proxy(req: NextRequest) {
  const res = NextResponse.next({ request: { headers: requestHeaders(req) } });
  if (!inFactoryEnv()) {
    res.headers.set("X-Frame-Options", "SAMEORIGIN");
    res.headers.set("Content-Security-Policy", "frame-ancestors 'self'");
  }
  return res;
}

export const config = { matcher: "/:path*" };
