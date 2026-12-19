-- The Teacher's decision on a Flag: a comment for the Student (anonymous), and when it was made.
ALTER TABLE flags ADD COLUMN IF NOT EXISTS comment text NOT NULL DEFAULT '';
ALTER TABLE flags ADD COLUMN IF NOT EXISTS decided_at timestamptz;
