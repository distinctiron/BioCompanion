-- Publish history is kept by Subject id, not by title. Safe to run again.
ALTER TABLE audit_log ADD COLUMN IF NOT EXISTS subject_id uuid;
CREATE INDEX IF NOT EXISTS audit_log_subject ON audit_log (subject_id, at);
