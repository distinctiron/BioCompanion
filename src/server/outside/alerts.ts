import type { ServerLog } from "../log";
import type { Email } from "./email";
import type { AlertKind, OutsideRecords } from "./records";

/** AI failures this close together count as "repeated". */
const failureWindowMs = 10 * 60_000;
const failuresBeforeAlert = 3;

/** At most one alert of a kind within this time. */
const cooldownMs: Record<AlertKind, number> = {
  "ai-failures": 60 * 60_000,
  "spending-limit": 24 * 60 * 60_000,
};

const messages: Record<AlertKind, { subject: string; text: string }> = {
  "ai-failures": {
    subject: "Biology Companion: AI calls keep failing",
    text:
      "Several AI calls failed in the last few minutes. Students see 'The assistant could not answer just now', " +
      "and short answers wait as Awaiting marking until the AI is back.\n\n" +
      "Flere AI-kald er fejlet inden for de sidste minutter. Eleverne får besked om at prøve igen, " +
      "og korte svar venter på bedømmelse, indtil AI'en virker igen.",
  },
  "spending-limit": {
    subject: "Biology Companion: the AI Gateway spending limit is reached",
    text:
      "The monthly spending limit on Vercel AI Gateway is reached. The assistants are paused and short answers " +
      "wait as Awaiting marking until the limit is raised or the month ends.\n\n" +
      "Den månedlige udgiftsgrænse på Vercel AI Gateway er nået. Assistenterne er sat på pause, og korte svar " +
      "venter på bedømmelse, indtil grænsen hæves, eller måneden er omme.",
  },
};

export type Alerts = ReturnType<typeof alerts>;

/** Tells the Teacher by email when AI calls keep failing or the spending limit is reached. */
export function alerts(deps: { records: OutsideRecords; email: Email; log: ServerLog; teacherEmail: string; now: () => Date }) {
  async function send(kind: AlertKind) {
    if (!(await deps.records.claimAlert(kind, deps.now(), cooldownMs[kind]))) return;
    try {
      await deps.email.send({ to: deps.teacherEmail, ...messages[kind] });
      deps.log.alertSent(kind);
    } catch (error) {
      deps.log.error("alert-email", error);
    }
  }

  return {
    /** A request could not be answered because the AI failed. */
    async aiFailed() {
      const recent = await deps.records.noteAiFailure(deps.now(), failureWindowMs);
      if (recent >= failuresBeforeAlert) await send("ai-failures");
    },
    async spendingLimitReached() {
      await send("spending-limit");
    },
  };
}
