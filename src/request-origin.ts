/**
 * The header proxy.ts stamps on every request with the address it reached the app at, as Next
 * builds the request's URL: from the address the server listens on, or on Vercel from the host the
 * platform routed. It overwrites whatever a client sent under that name, so pages, which see the
 * headers but not the URL, can read an address no client chose. The Host and X-Forwarded-* headers
 * a client sends are never trusted for it.
 */
export const REQUEST_ORIGIN_HEADER = "x-biology-companion-origin";
