import { createServer } from "node:http";
import next from "next";
import { STUDIO_LOCAL_HEADER } from "../src/studio-access";

/** This computer's own addresses (IPv4, IPv6 and IPv4 written as IPv6). */
export function isLoopback(address: string | undefined): boolean {
  return !!address && (address === "::1" || address.startsWith("127.") || address.startsWith("::ffff:127."));
}

/** A request for the generation studio: its page or anything under it. */
export function studioRequest(url: string): boolean {
  const path = url.split("?")[0];
  return path === "/studio" || path.startsWith("/studio/");
}

/**
 * The app, served from this computer. The generation studio has no sign-in, so it answers only requests
 * from this computer: one from another machine on the network is refused here, before the app sees it.
 * Requests from this computer are marked (STUDIO_LOCAL_HEADER); a mark the client sent is removed first.
 */
export async function serveLocally(port: number) {
  const app = next({ dev: false, port });
  const handle = app.getRequestHandler();
  await app.prepare();
  const server = createServer((req, res) => {
    delete req.headers[STUDIO_LOCAL_HEADER];
    const local = isLoopback(req.socket.remoteAddress);
    if (studioRequest(req.url ?? "/") && !local) {
      res.writeHead(403, { "content-type": "text/plain; charset=utf-8" });
      res.end("The generation studio answers only on the computer it runs on.");
      return;
    }
    if (local) req.headers[STUDIO_LOCAL_HEADER] = "1";
    void handle(req, res);
  });
  await new Promise<void>((resolve) => server.listen(port, resolve));
  console.log(`Biology Companion is listening on port ${port}`);
  return server;
}
