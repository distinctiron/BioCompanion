-- The generation studio (Milestone 1, local only): the drafts the assistant makes, their approval, and the
-- Teacher's ratings and feedback. Nothing here reaches students or the catalog. Safe to run again.
CREATE TABLE IF NOT EXISTS studio_drafts (
  id uuid PRIMARY KEY,
  kind text NOT NULL,
  request text NOT NULL,
  code text NOT NULL,
  adjustable jsonb NOT NULL DEFAULT '[]',
  approved_at timestamptz,
  created_at timestamptz NOT NULL,
  updated_at timestamptz NOT NULL
);
CREATE TABLE IF NOT EXISTS studio_feedback (
  id uuid PRIMARY KEY,
  draft_id uuid NOT NULL REFERENCES studio_drafts (id) ON DELETE CASCADE,
  rating text NOT NULL,
  text text NOT NULL,
  at timestamptz NOT NULL
);
