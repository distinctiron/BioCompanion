-- What the outside services keep: anonymous counts and times, never any text.
-- Safe to run again.

-- One row per Guard block category, with how many texts it blocked.
CREATE TABLE IF NOT EXISTS guard_block_counts (
  category text PRIMARY KEY,
  count integer NOT NULL DEFAULT 0
);

-- When recent AI requests failed, to tell repeated failures apart.
CREATE TABLE IF NOT EXISTS ai_failures (
  at timestamptz NOT NULL
);
CREATE INDEX IF NOT EXISTS ai_failures_at ON ai_failures (at);

-- When the Teacher was last alerted, per kind of alert.
CREATE TABLE IF NOT EXISTS teacher_alerts_sent (
  kind text PRIMARY KEY,
  at timestamptz NOT NULL
);
