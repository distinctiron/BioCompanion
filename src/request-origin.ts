/**
 * The header proxy.ts stamps on every request with the address it reached the app at, as Next
 * builds the request's URL: from the address the server listens on, or on Vercel from the host the
 * platform routed. It overwrites whatever a client sent under that name, so pages, which see the
 * headers but not the URL, can read a host no client chose: the Host and X-Forwarded-Host headers a
 * client sends are never trusted for it. The scheme is another matter: under `next start` Next takes
 * the URL's protocol from the client's X-Forwarded-Proto, so without APP_URL a client can turn http
 * into https (or back) in its own requests. The links still point at this app's own host.
 */
export const REQUEST_ORIGIN_HEADER = "x-biology-companion-origin";
