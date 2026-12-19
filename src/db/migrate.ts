import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import { openPostgres, type Database } from "./database";

const MIGRATIONS_DIR = path.join(process.cwd(), "migrations");

/** Applies every migration in migrations/ not applied yet, in name order. Safe to run again. */
export async function migrate(db: Database): Promise<string[]> {
  await db.exec("CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())");
  const done = new Set((await db.query<{ name: string }>("SELECT name FROM schema_migrations")).map((r) => r.name));
  const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith(".sql")).sort();
  const applied: string[] = [];
  for (const file of files) {
    if (done.has(file)) continue;
    const sql = await readFile(path.join(MIGRATIONS_DIR, file), "utf8");
    await db.exec(`BEGIN;\n${sql}\nINSERT INTO schema_migrations (name) VALUES ('${file.replace(/'/g, "''")}');\nCOMMIT;`);
    applied.push(file);
  }
  return applied;
}

export async function migrateDatabaseAt(url: string): Promise<string[]> {
  const db = await openPostgres(url);
  try {
    return await migrate(db);
  } finally {
    await db.close?.();
  }
}
