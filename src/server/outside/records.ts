import { blockCategories, type BlockCategory } from "./ai";

export type AlertKind = "ai-failures" | "spending-limit";

/**
 * What the outside-services module keeps in the database. It holds no text at
 * all: blocked prompts leave only a count for their category.
 */
export interface OutsideRecords {
  addGuardBlock(category: BlockCategory): Promise<void>;
  guardBlockCounts(): Promise<Record<BlockCategory, number>>;
  /** Notes that an AI request failed at `at`; returns how many failed within `windowMs` up to then. */
  noteAiFailure(at: Date, windowMs: number): Promise<number>;
  /**
   * Claims the right to send an alert of this kind at `at`: true, and remembered, when
   * none was sent within `cooldownMs` before; false otherwise.
   */
  claimAlert(kind: AlertKind, at: Date, cooldownMs: number): Promise<boolean>;
}

export function zeroCounts(): Record<BlockCategory, number> {
  return Object.fromEntries(blockCategories.map((c) => [c, 0])) as Record<BlockCategory, number>;
}

/** The stand-in records: kept in memory, for tests and check mode. */
export class MemoryRecords implements OutsideRecords {
  private blocks = zeroCounts();
  private failures: number[] = [];
  private lastAlert = new Map<AlertKind, number>();

  async addGuardBlock(category: BlockCategory) {
    this.blocks[category] += 1;
  }

  async guardBlockCounts() {
    return { ...this.blocks };
  }

  async noteAiFailure(at: Date, windowMs: number) {
    const t = at.getTime();
    this.failures = [...this.failures.filter((f) => f > t - windowMs), t];
    return this.failures.length;
  }

  async claimAlert(kind: AlertKind, at: Date, cooldownMs: number) {
    const last = this.lastAlert.get(kind);
    if (last !== undefined && at.getTime() - last < cooldownMs) return false;
    this.lastAlert.set(kind, at.getTime());
    return true;
  }

  /** Everything this store holds, so a test can check that no text is among it. */
  everythingStored(): unknown {
    return { blocks: this.blocks, failures: this.failures, lastAlert: [...this.lastAlert] };
  }
}
