/**
 * Runs once as the server starts (also on Vercel, where scripts/start.ts does not run):
 * refuses to start when a setting is missing outside check mode, and runs the migrations
 * so a fresh database works on the first request.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { readSettings } = await import("./src/settings");
  const settings = readSettings(); // throws, naming every missing setting
  if (!settings.checkMode) {
    const { migrateDatabaseAt } = await import("./src/db/migrate");
    await migrateDatabaseAt(settings.databaseUrl!);
  }
}
