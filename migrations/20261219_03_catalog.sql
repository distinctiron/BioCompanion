-- The Catalog: Subjects (with a free-text Level) and their ordered Modules. Safe to run again.
CREATE TABLE IF NOT EXISTS subjects (
  id uuid PRIMARY KEY,
  title text NOT NULL,
  level text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS modules (
  id uuid PRIMARY KEY,
  subject_id uuid NOT NULL REFERENCES subjects (id) ON DELETE CASCADE,
  name text NOT NULL,
  summary text NOT NULL DEFAULT '',
  position integer NOT NULL
);
CREATE INDEX IF NOT EXISTS modules_subject ON modules (subject_id, position);
-- What the Teacher published, and when.
CREATE TABLE IF NOT EXISTS audit_log (
  id uuid PRIMARY KEY,
  item text NOT NULL,
  action text NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);
