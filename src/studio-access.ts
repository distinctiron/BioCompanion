/**
 * Who reaches the generation studio. The local server (scripts/local-server.ts) stamps STUDIO_LOCAL_HEADER on
 * a request that came from this computer, after removing any the client sent, and refuses a request for the
 * studio from anywhere else. The deployed app (on Vercel) has no such server, and the studio is never open there.
 */
export const STUDIO_LOCAL_HEADER = "x-studio-local";

export function studioOpen(headers: Headers, env: Record<string, string | undefined> = process.env): boolean {
  return !env.VERCEL && headers.get(STUDIO_LOCAL_HEADER) === "1";
}
