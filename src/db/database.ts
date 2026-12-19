import { randomUUID } from "node:crypto";

/** The one way the app reaches Postgres: Neon on the target, PGlite in check mode. */
export interface Database {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  /** Runs several statements at once, with no parameters (migrations). */
  exec(sql: string): Promise<void>;
  close?(): Promise<void>;
}

export async function openPostgres(url: string): Promise<Database> {
  const { Pool } = (await import("pg")).default;
  const pool = new Pool({ connectionString: url, max: 5 });
  return {
    async query(sql, params) {
      return (await pool.query(sql, params as unknown[])).rows;
    },
    async exec(sql) {
      await pool.query(sql);
    },
    async close() {
      await pool.end();
    },
  };
}

/** An embedded Postgres in memory, migrated and (unless asked not to) seeded. */
export async function openCheckDatabase(opts: { seed?: boolean } = {}): Promise<Database> {
  const { PGlite } = await import("@electric-sql/pglite");
  const pg = new PGlite();
  const db: Database = {
    async query(sql, params) {
      return (await pg.query(sql, params as unknown[])).rows as never;
    },
    async exec(sql) {
      await pg.exec(sql);
    },
  };
  if (opts.seed !== false) {
    const { migrate } = await import("./migrate");
    const { seed } = await import("../check/seed");
    await migrate(db);
    await seed(db);
  }
  return db;
}

export const newId = () => randomUUID();
