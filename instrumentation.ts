/**
 * Runs once as the server starts, before it takes a request (under `npm start` and on Vercel):
 * refuses to start when a setting is missing outside check mode, and runs the migrations
 * so a fresh database works on the first request.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { prepareToStart } = await import("./src/db/migrate");
  await prepareToStart();
}
