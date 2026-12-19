/**
 * Every setting the app reads, from the environment only.
 * In check mode (FACTORY_CHECK=1) none of them is read: every outside service has a stand-in.
 */
type Env = Record<string, string | undefined>;

export type Settings = {
  checkMode: boolean;
  /** Set on previews only: turns on the factory pass, overlay and framing. */
  factoryPassKey?: string;
  appUrl?: string;
  sessionSecret: string;
  databaseUrl?: string;
  blobToken?: string;
  resendApiKey?: string;
  aiGatewayApiKey?: string;
  teacherEmail?: string;
  /** Authorises the scheduled job; optional, the job answers 404 without it. */
  cronSecret?: string;
};

export class MissingSettingsError extends Error {
  constructor(public readonly missing: string[]) {
    super(`Biology Companion cannot start: missing setting${missing.length > 1 ? "s" : ""} ${missing.join(", ")}`);
  }
}

/** Only used in check mode, where nothing real is at stake. */
const CHECK_SESSION_SECRET = "check-mode-session-secret-not-for-real-use";

export function readSettings(env: Env = process.env): Settings {
  const optional = {
    factoryPassKey: env.FACTORY_PASS_KEY || undefined,
    appUrl: env.APP_URL || undefined,
  };
  if (checkModeEnv(env)) {
    return { checkMode: true, sessionSecret: CHECK_SESSION_SECRET, ...optional };
  }
  const needed = ["DATABASE_URL", "BLOB_READ_WRITE_TOKEN", "RESEND_API_KEY", "SESSION_SECRET", "TEACHER_EMAIL"];
  // On Vercel the deployment's own token reaches the gateway.
  if (!env.VERCEL) needed.splice(3, 0, "AI_GATEWAY_API_KEY");
  const missing = needed.filter((name) => !env[name]);
  if (missing.length) throw new MissingSettingsError(missing);
  return {
    checkMode: false,
    ...optional,
    databaseUrl: env.DATABASE_URL,
    blobToken: env.BLOB_READ_WRITE_TOKEN,
    resendApiKey: env.RESEND_API_KEY,
    aiGatewayApiKey: env.AI_GATEWAY_API_KEY || undefined,
    sessionSecret: env.SESSION_SECRET!,
    teacherEmail: env.TEACHER_EMAIL,
    cronSecret: env.CRON_SECRET || undefined,
  };
}

/** True when the factory's frame and overlay are on: check mode, or a preview with a pass key. */
export function inFactory(s: Settings): boolean {
  return inFactoryEnv({ FACTORY_CHECK: s.checkMode ? "1" : undefined, FACTORY_PASS_KEY: s.factoryPassKey });
}

/** Check mode, from the environment alone (for the proxy, which opens no database). */
export function checkModeEnv(env: Env = process.env): boolean {
  return env.FACTORY_CHECK === "1";
}

/** Same as inFactory, from the environment alone (for the proxy and the layout, which open no database). */
export function inFactoryEnv(env: Env = process.env): boolean {
  return checkModeEnv(env) || Boolean(env.FACTORY_PASS_KEY);
}
