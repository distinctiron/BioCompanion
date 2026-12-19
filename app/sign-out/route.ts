import { app } from "@/app-context";
import { inFactory } from "@/settings";
import { isHttps, sessionCookieHeader } from "@/session";

export async function POST(req: Request) {
  const { settings } = await app();
  const cookie = sessionCookieHeader("", { https: isHttps(req), framed: inFactory(settings), maxAge: 0 });
  return new Response(null, { status: 303, headers: { location: new URL("/login", req.url).toString(), "set-cookie": cookie } });
}
