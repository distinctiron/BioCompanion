// Starts the app. It checks every setting first, so a missing one ends it with a non-zero code
// and a plain message before anything listens; the server's instrumentation (prepareToStart)
// then checks them again and runs the migrations before it takes a request.
import { readSettings, MissingSettingsError } from "../src/settings";
import { serveLocally } from "./local-server";

async function main() {
  try {
    readSettings();
  } catch (e) {
    if (e instanceof MissingSettingsError) {
      console.error(e.message);
      process.exit(1);
    }
    throw e;
  }
  (process.env as Record<string, string | undefined>).NODE_ENV ??= "production";
  const server = await serveLocally(Number(process.env.PORT || 3000));
  for (const sig of ["SIGINT", "SIGTERM"] as const) process.on(sig, () => server.close(() => process.exit(0)));
}

main().catch((e) => {
  console.error("Biology Companion could not start:", e instanceof Error ? e.message : e);
  process.exit(1);
});
