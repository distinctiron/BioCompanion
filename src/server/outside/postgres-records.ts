import type { BlockCategory } from "./ai";
import { type AlertKind, type OutsideRecords, zeroCounts } from "./records";

/** What this adapter needs from a Postgres client; `pg`, Neon's driver and PGlite all fit. */
export interface SqlClient {
  query<T>(text: string, params?: unknown[]): Promise<{ rows: T[] }>;
}

/** The outside services' records in Postgres (tables made by migrations/20261219_02_outside_records.sql). */
export class PostgresRecords implements OutsideRecords {
  constructor(private readonly db: SqlClient) {}

  async addGuardBlock(category: BlockCategory) {
    await this.db.query(
      `INSERT INTO guard_block_counts (category, count) VALUES ($1, 1)
       ON CONFLICT (category) DO UPDATE SET count = guard_block_counts.count + 1`,
      [category],
    );
  }

  async guardBlockCounts() {
    const counts = zeroCounts();
    const { rows } = await this.db.query<{ category: BlockCategory; count: number }>(
      "SELECT category, count FROM guard_block_counts",
    );
    for (const row of rows) if (row.category in counts) counts[row.category] = Number(row.count);
    return counts;
  }

  async noteAiFailure(at: Date, windowMs: number) {
    const since = new Date(at.getTime() - windowMs);
    await this.db.query("DELETE FROM ai_failures WHERE at <= $1", [since]);
    await this.db.query("INSERT INTO ai_failures (at) VALUES ($1)", [at]);
    const { rows } = await this.db.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM ai_failures WHERE at > $1 AND at <= $2",
      [since, at],
    );
    return Number(rows[0]?.n ?? 0);
  }

  async claimAlert(kind: AlertKind, at: Date, cooldownMs: number) {
    const { rows } = await this.db.query(
      `INSERT INTO teacher_alerts_sent (kind, at) VALUES ($1, $2)
       ON CONFLICT (kind) DO UPDATE SET at = EXCLUDED.at WHERE teacher_alerts_sent.at <= $3
       RETURNING kind`,
      [kind, at, new Date(at.getTime() - cooldownMs)],
    );
    return rows.length === 1;
  }
}
