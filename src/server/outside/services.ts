import { type ServerLog, serverLog } from "../log";
import { BlobStorage } from "./blob-storage";
import { Outbox } from "./email";
import { GatewayAi } from "./gateway-ai";
import { createOutside } from "./outside";
import { PostgresRecords, type SqlClient } from "./postgres-records";
import { MemoryRecords } from "./records";
import { ResendEmail } from "./resend-email";
import { StandInAi } from "./stand-ins";
import { MemoryStorage } from "./storage";

type Env = Record<string, string | undefined>;

/**
 * The outside services for this run of the app: the stand-ins in check mode
 * (FACTORY_CHECK=1, no setting read), the real AI Gateway, Resend and Vercel Blob
 * otherwise. Outside check mode it never falls back to a stand-in: a missing
 * setting throws, naming every one that is missing.
 *
 * `db` is the app's Postgres client, where the Guard block counts and alert state live.
 */
export function outsideServices(env: Env, deps: { log?: ServerLog; db?: SqlClient } = {}) {
  const log = deps.log ?? serverLog();

  if (env.FACTORY_CHECK === "1") {
    return createOutside(
      {
        gateway: new StandInAi(),
        email: new Outbox((line) => console.log(line)),
        storage: new MemoryStorage(),
        records: deps.db ? new PostgresRecords(deps.db) : new MemoryRecords(),
        log,
      },
      { teacherEmail: "teacher@example.org" },
    );
  }

  const missing = [
    !env.TEACHER_EMAIL && "TEACHER_EMAIL",
    !env.AI_GATEWAY_API_KEY && !env.VERCEL && "AI_GATEWAY_API_KEY",
    !env.BLOB_READ_WRITE_TOKEN && "BLOB_READ_WRITE_TOKEN",
    !env.RESEND_API_KEY && "RESEND_API_KEY",
    !deps.db && "a database client for the records (DATABASE_URL)",
  ].filter(Boolean);
  if (missing.length > 0) throw new Error(`Cannot reach the outside services. Missing: ${missing.join(", ")}`);

  return createOutside(
    {
      gateway: new GatewayAi(env.AI_GATEWAY_API_KEY),
      email: new ResendEmail(env.RESEND_API_KEY!),
      storage: new BlobStorage(env.BLOB_READ_WRITE_TOKEN!),
      records: new PostgresRecords(deps.db!),
      log,
    },
    { teacherEmail: env.TEACHER_EMAIL! },
  );
}

export type OutsideServices = ReturnType<typeof outsideServices>;
