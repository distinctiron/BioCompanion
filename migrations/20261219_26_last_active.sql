-- When a person last signed in; the roster shows it for Students. Safe to run again.
ALTER TABLE people ADD COLUMN IF NOT EXISTS last_active_at timestamptz;
