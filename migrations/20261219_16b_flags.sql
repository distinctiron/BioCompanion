-- Flags: a Student's one-time request that the Teacher check an AI-marked short answer. Safe to run again.
-- Only what the teacher menu's count needs so far; flagging (ticket 17) and reviewing (ticket 18) add the rest.
CREATE TABLE IF NOT EXISTS flags (
  id uuid PRIMARY KEY,
  attempt_id uuid NOT NULL REFERENCES attempts (id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'kept', 'changed', 'withdrawn')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS flags_waiting ON flags (status) WHERE status = 'waiting';
