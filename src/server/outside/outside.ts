import type { ServerLog } from "../log";
import type { AiGateway } from "./ai";
import { alerts } from "./alerts";
import type { Email } from "./email";
import { guardedAi } from "./guarded-ai";
import type { OutsideRecords } from "./records";
import type { Storage } from "./storage";

export type OutsideAdapters = {
  gateway: AiGateway;
  email: Email;
  storage: Storage;
  records: OutsideRecords;
  log: ServerLog;
};

export type OutsideOptions = {
  teacherEmail: string;
  now?: () => Date;
  guardTimeoutMs?: number;
};

/**
 * The one place where the server reaches the AI Gateway, email and file storage.
 * Everything else in the app talks to what this returns:
 * - `ai.ask` is the only way to the models, and it puts the Guard first;
 * - `email` sends mail;
 * - `storage` keeps media files privately and gives 15-minute links to them;
 * - `guardBlockCounts` gives the anonymous counts of blocked texts per category.
 * Failures of the AI are logged without content and, when repeated, emailed to the Teacher.
 */
export function createOutside(adapters: OutsideAdapters, options: OutsideOptions) {
  const now = options.now ?? (() => new Date());
  const teacherAlerts = alerts({ ...adapters, teacherEmail: options.teacherEmail, now });
  return {
    ai: guardedAi({ ...adapters, alerts: teacherAlerts, guardTimeoutMs: options.guardTimeoutMs ?? 10_000 }),
    email: adapters.email,
    storage: adapters.storage,
    guardBlockCounts: () => adapters.records.guardBlockCounts(),
  };
}

export type Outside = ReturnType<typeof createOutside>;
