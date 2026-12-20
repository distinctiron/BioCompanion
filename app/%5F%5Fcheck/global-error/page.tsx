import { notFound } from "next/navigation";

/**
 * Check mode only: the proxy marks a request for this page so the shared layout fails on it
 * (src/check/layout-fails.ts), and the page that stands in for the layout (app/global-error.tsx) shows.
 * Anywhere else it is not found.
 */
export default function CheckGlobalError() {
  notFound();
}
