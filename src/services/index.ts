import type { Database } from "../db/database";
import type { Settings } from "../settings";
import { type ServerLog, serverLog } from "../server/log";
import { blobMedia } from "../server/outside/blob-storage";
import { Outbox, type EmailMessage } from "../server/outside/email";
import { GatewayAi } from "../server/outside/gateway-ai";
import { createOutside } from "../server/outside/outside";
import { PostgresRecords } from "../server/outside/postgres-records";
import { ResendEmail } from "../server/outside/resend-email";
import { StandInAi } from "../server/outside/stand-ins";
import { memoryMedia } from "../server/outside/storage";

export type { Email, EmailMessage } from "../server/outside/email";
export type { MediaStore, UploadTarget } from "../server/outside/storage";

type Fetch = (url: string, init?: RequestInit) => Promise<Response>;

/**
 * The outside services the server reaches, each behind its one interface (server/outside): the AI
 * Gateway (only through the Guard, `ai.ask`), email and the media store. The real adapter outside
 * check mode, its stand-in in check mode; never a stand-in outside check mode.
 *
 * `db` is the app's database, where the Guard's block counts and alert state live.
 */
export function outsideServices(settings: Settings, deps: { db: Database; fetch?: Fetch; log?: ServerLog }) {
  const records = new PostgresRecords({ query: async <T>(text: string, params?: unknown[]) => ({ rows: await deps.db.query<T>(text, params) }) });
  if (settings.checkMode) {
    const gateway = new StandInAi();
    const lines: string[] = [];
    const log = deps.log ?? serverLog((line) => (console.log(line), lines.push(line)));
    const email = new Outbox((line) => console.log(line));
    const outside = createOutside({ gateway, email, records, log }, { teacherEmail: settings.teacherEmail ?? "teacher@example.org" });
    const check: CheckHandles = { ai: gateway, logLines: () => [...lines], mail: () => email.sent() };
    return { ...outside, media: memoryMedia(), check };
  }
  const outside = createOutside(
    { gateway: new GatewayAi(settings.aiGatewayApiKey), email: new ResendEmail(settings.resendApiKey!, deps.fetch), records, log: deps.log ?? serverLog() },
    { teacherEmail: settings.teacherEmail! },
  );
  return { ...outside, media: blobMedia(settings.blobToken!), check: undefined as CheckHandles | undefined };
}

/**
 * Check mode only: the stand-in AI to script and read, the server log lines the Guarded AI wrote, and
 * every email the stand-in "sent", oldest first (plain functions, so whoever reads them needs no class:
 * the app lives on globalThis and may have been made by another bundle, whose classes are not this one's).
 */
export type CheckHandles = { ai: StandInAi; logLines: () => string[]; mail: () => EmailMessage[] };

export type OutsideServices = ReturnType<typeof outsideServices>;
