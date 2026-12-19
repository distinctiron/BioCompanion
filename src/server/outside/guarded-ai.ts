import { AiFailure, type AiGateway, type AiUse, type BlockCategory, type GuardVerdict, type ModelPrompt } from "./ai";
import type { OutsideRecords } from "./records";
import type { ServerLog } from "../log";
import type { Alerts } from "./alerts";

export type AskRequest = {
  use: AiUse;
  /** The free text a person typed. It goes to the Guard before anything else. */
  freeText: string;
  /** Builds what the main model gets. Called only when the Guard passed the text. */
  prompt: (checkedText: string) => ModelPrompt;
  /** Called with each piece of the main model's reply as it arrives, after the Guard passed. */
  onChunk?: (text: string) => void;
  /** Called before a new try of the main model, when pieces of a failed try were already handed on. */
  onRestart?: () => void;
};

/**
 * - `answered`: the Guard passed the text and the main model answered.
 * - `blocked`: the Guard blocked the text. Nothing was sent on; the caller must not store the text.
 * - `unavailable`: the request could not be sent safely (Guard or model down, or the
 *   spending limit reached). The caller shows "could not answer just now" with Retry.
 */
export type AskOutcome =
  | { status: "answered"; text: string }
  | { status: "blocked"; category: BlockCategory }
  | { status: "unavailable"; reason: "ai-down" | "spending-limit" };

/** A failed main-model call is tried again twice before the request counts as unavailable. */
const retries = 2;

type Deps = { gateway: AiGateway; records: OutsideRecords; log: ServerLog; alerts: Alerts; guardTimeoutMs: number };

export function guardedAi(deps: Deps) {
  return {
    /**
     * Sends free text to a model, Guard first. Text the Guard blocks, or that it
     * could not check, never reaches the main model; a block leaves only a count
     * for its category. A failed main-model call is tried twice more. Failures are
     * logged without content and, when repeated, emailed to the Teacher.
     */
    async ask(request: AskRequest): Promise<AskOutcome> {
      let verdict: GuardVerdict;
      try {
        verdict = await askGuard(deps, request.freeText);
      } catch (error) {
        deps.log.aiFailure({ use: request.use, stage: "guard", error });
        return unavailable(deps, error);
      }
      if (!verdict.pass) {
        await deps.records.addGuardBlock(verdict.category);
        deps.log.guardBlock({ use: request.use, category: verdict.category });
        return { status: "blocked", category: verdict.category };
      }
      const prompt = request.prompt(request.freeText);
      let lastError: unknown;
      for (let attempt = 0; attempt <= retries; attempt++) {
        let streamed = false;
        try {
          if (attempt > 0) request.onRestart?.();
          const onChunk = request.onChunk && ((text: string) => ((streamed = true), request.onChunk!(text)));
          return { status: "answered", text: await deps.gateway.complete(prompt, request.use, onChunk) };
        } catch (error) {
          lastError = error;
          if (streamed) request.onRestart?.();
          deps.log.aiFailure({ use: request.use, stage: "model", error });
          if (error instanceof AiFailure && error.kind === "spending-limit") break;
        }
      }
      return unavailable(deps, lastError);
    },
  };
}

/** The Guard's verdict, or an AiFailure when it fails or does not answer in time. */
async function askGuard(deps: Deps, text: string): Promise<GuardVerdict> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), deps.guardTimeoutMs);
  try {
    return await Promise.race([
      deps.gateway.guard(text, controller.signal),
      new Promise<never>((_, reject) =>
        controller.signal.addEventListener("abort", () => reject(new AiFailure("unavailable", "guard-timeout"))),
      ),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

async function unavailable(deps: Deps, error: unknown): Promise<AskOutcome> {
  if (error instanceof AiFailure && error.kind === "spending-limit") {
    await deps.alerts.spendingLimitReached();
    return { status: "unavailable", reason: "spending-limit" };
  }
  await deps.alerts.aiFailed();
  return { status: "unavailable", reason: "ai-down" };
}
