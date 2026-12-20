-- What a Lesson drafted by the assistant was drafted from: how many Questions, on which theme. Safe to run again.
ALTER TABLE lessons ADD COLUMN IF NOT EXISTS drafted_from_count integer;
ALTER TABLE lessons ADD COLUMN IF NOT EXISTS drafted_from_theme text;
