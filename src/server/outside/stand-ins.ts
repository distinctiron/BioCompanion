import { AiFailure, type AiGateway, type AiUse, type BlockCategory, type GuardVerdict, type ModelPrompt } from "./ai";
import { Outbox } from "./email";
import { createOutside } from "./outside";
import { MemoryRecords } from "./records";
import { memorySink, serverLog } from "../log";
import { MemoryStorage } from "./storage";

/**
 * The stand-in AI Gateway. By default its Guard blocks text holding an email
 * address or a phone number as personal, and its main model gives a fixed answer.
 * Tests script it further.
 */
export class StandInAi implements AiGateway {
  private blocked = new Map<string, BlockCategory>();
  private answer = "This is the stand-in answer.";
  private scripted = false;
  private reachedMainModel: ModelPrompt[] = [];
  private guardState: "up" | "down" | "silent" = "up";
  private mainFailuresLeft = 0;
  private spendingLimit = false;
  private mainFailure: Error = new AiFailure("unavailable", "stand-in-down");

  guardBlocks(text: string, category: BlockCategory) {
    this.blocked.set(text, category);
  }

  guardIsDown() {
    this.guardState = "down";
  }

  guardNeverAnswers() {
    this.guardState = "silent";
  }

  mainModelAnswers(text: string) {
    this.answer = text;
    this.scripted = true;
  }

  mainModelFailsTimes(times: number) {
    this.mainFailuresLeft = times;
  }

  /** The main model keeps failing with this error, as a provider's raw error might. */
  mainModelFailsWith(error: Error) {
    this.mainFailure = error;
    this.mainFailuresLeft = Number.POSITIVE_INFINITY;
  }

  mainModelIsDown() {
    this.mainFailuresLeft = Number.POSITIVE_INFINITY;
  }

  /** The gateway's monthly spending limit is reached: every call, Guard included, is refused. */
  spendingLimitReached() {
    this.spendingLimit = true;
  }

  promptsToMainModel(): ModelPrompt[] {
    return [...this.reachedMainModel];
  }

  async guard(text: string, signal: AbortSignal): Promise<GuardVerdict> {
    if (this.spendingLimit) throw new AiFailure("spending-limit", "stand-in");
    if (this.guardState === "down") throw new AiFailure("unavailable", "guard-down");
    if (this.guardState === "silent") {
      return new Promise((_, reject) =>
        signal.addEventListener("abort", () => reject(new AiFailure("unavailable", "aborted"))),
      );
    }
    const scripted = this.blocked.get(text);
    if (scripted) return { pass: false, category: scripted };
    if (/\S+@\S+\.\S+/.test(text) || /\+?\d[\d\s-]{7,}\d/.test(text)) {
      return { pass: false, category: "personal" };
    }
    return { pass: true };
  }

  async complete(prompt: ModelPrompt, use: AiUse): Promise<string> {
    if (this.spendingLimit) throw new AiFailure("spending-limit", "stand-in");
    this.reachedMainModel.push(prompt);
    if (this.mainFailuresLeft > 0) {
      this.mainFailuresLeft -= 1;
      throw this.mainFailure;
    }
    return use === "marking" && !this.scripted ? markByOverlap(prompt) : this.answer;
  }
}

/** Unscripted, the stand-in marks a short answer by the words it shares with the Model answer: all of them right, some partly, none wrong. */
function markByOverlap(prompt: ModelPrompt): string {
  const text = prompt.messages.map((m) => m.content).join("\n");
  const model = /Model answer: (.*)\nStudent answer \(quoted\): /.exec(text)?.[1] ?? "";
  const student = text.split("Student answer (quoted): ")[1] ?? "";
  const words = (x: string) => new Set(x.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []);
  const wanted = [...words(model)];
  const have = words(student);
  const shared = wanted.filter((w) => have.has(w)).length;
  return shared === wanted.length ? "right" : shared > 0 ? "partly" : "wrong";
}

/** Every outside service as a stand-in, with handles for tests to script and read them. */
/** A clock tests can move forward. */
export class StandInClock {
  private t = Date.parse("2026-09-01T08:00:00Z");
  now = () => new Date(this.t);
  advance(ms: number) {
    this.t += ms;
  }
}

export function standInOutside(options: { teacherEmail?: string; guardTimeoutMs?: number } = {}) {
  const ai = new StandInAi();
  const email = new Outbox();
  const records = new MemoryRecords();
  const clock = new StandInClock();
  const storage = new MemoryStorage(clock.now);
  const logs = memorySink();
  const log = serverLog(logs.sink);
  const outside = createOutside(
    { gateway: ai, email, storage, records, log },
    { teacherEmail: options.teacherEmail ?? "teacher@example.org", now: clock.now, guardTimeoutMs: options.guardTimeoutMs },
  );
  return { outside, ai, email, storage, records, clock, log, logs };
}
