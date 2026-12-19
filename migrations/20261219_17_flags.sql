-- A Student's Flag on an AI-marked short answer, one per Attempt. status: waiting, then kept or changed by the Teacher.
CREATE TABLE IF NOT EXISTS flags (
  id uuid PRIMARY KEY,
  attempt_id uuid NOT NULL UNIQUE REFERENCES attempts (id) ON DELETE CASCADE,
  note text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'waiting' CHECK (status IN ('waiting', 'kept', 'changed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
