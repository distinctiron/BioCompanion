/**
 * Runs once as the server starts, before it takes a request (under `npm start` and on Vercel):
 * refuses to start when a setting is missing outside check mode, runs the migrations so a fresh
 * database works on the first request and, when APP_URL says where the app is, emails the Teacher
 * the link to register the first passkey. That email failing does not stop the app: the next
 * visit to Login tries again.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { prepareToStart } = await import("./src/db/migrate");
  const settings = await prepareToStart();
  if (!settings.appUrl) return;
  const { firstStart } = await import("./src/app-context");
  await firstStart({ origin: new URL(settings.appUrl).origin }).catch((e) =>
    console.error("first start: the passkey setup email could not be sent yet:", e instanceof Error ? e.message : e),
  );
}
