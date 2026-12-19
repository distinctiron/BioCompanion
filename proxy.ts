import { NextResponse, type NextRequest } from "next/server";
import { inFactoryEnv } from "./src/settings";

/**
 * Framing: inside the factory (check mode, or a preview with a pass key) the app may be
 * shown in a frame on another site; otherwise only this app may frame its pages.
 */
export function proxy(_req: NextRequest) {
  const res = NextResponse.next();
  if (!inFactoryEnv()) {
    res.headers.set("X-Frame-Options", "SAMEORIGIN");
    res.headers.set("Content-Security-Policy", "frame-ancestors 'self'");
  }
  return res;
}

export const config = { matcher: "/:path*" };
