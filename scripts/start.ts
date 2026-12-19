// Starts the app. It checks every setting first, so a missing one ends it with a non-zero code
// and a plain message before anything listens; the server's instrumentation (prepareToStart)
// then checks them again and runs the migrations before it takes a request.
import { spawn } from "node:child_process";
import { readSettings, MissingSettingsError } from "../src/settings";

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
  const port = process.env.PORT || "3000";
  const next = spawn("npx", ["next", "start", "-p", port], { stdio: "inherit", env: process.env });
  next.on("exit", (code) => process.exit(code ?? 0));
  for (const sig of ["SIGINT", "SIGTERM"] as const) process.on(sig, () => next.kill(sig));
}

main().catch((e) => {
  console.error("Biology Companion could not start:", e instanceof Error ? e.message : e);
  process.exit(1);
});
