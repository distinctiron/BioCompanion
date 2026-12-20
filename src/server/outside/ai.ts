/**
 * The AI Gateway port: what the rest of the outside-services module needs from
 * the models behind Vercel AI Gateway. Only `guarded-ai.ts` calls it; the rest of
 * the app reaches the models through `outside.ai.ask`, which puts the Guard first.
 */

/** The AI uses that carry free text, each of which passes the Guard first. */
export type AiUse = "assistant" | "marking" | "curriculum" | "simulation" | "studio";

/** Why the Guard blocks a text. Only an anonymous count per category is kept. */
export const blockCategories = ["personal", "special-category", "abuse", "off-topic"] as const;
export type BlockCategory = (typeof blockCategories)[number];

export type GuardVerdict = { pass: true } | { pass: false; category: BlockCategory };

/** What reaches the main model: built by the caller only after the Guard passed the text. */
export type ModelPrompt = {
  system: string;
  messages: { role: "user" | "assistant"; content: string }[];
};

export interface AiGateway {
  /** Asks the guard model about a text. Throws `AiFailure` when it cannot answer. */
  guard(text: string, signal: AbortSignal): Promise<GuardVerdict>;
  /**
   * Asks the main model. Throws `AiFailure` when it cannot answer. With `onChunk` the reply is
   * also handed on piece by piece as it arrives; the whole reply is still returned.
   */
  complete(prompt: ModelPrompt, use: AiUse, onChunk?: (text: string) => void): Promise<string>;
}

/**
 * The only error an AiGateway adapter throws. Its message never carries the
 * prompt or the model's reply, so it is safe to log.
 */
export class AiFailure extends Error {
  constructor(
    readonly kind: "unavailable" | "spending-limit",
    readonly code: string,
  ) {
    super(`AI ${kind} (${code})`);
    this.name = "AiFailure";
  }
}
