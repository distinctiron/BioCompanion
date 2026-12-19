-- A Lesson the curriculum assistant drafted from Students' Questions is marked, so the catalog editor says so. Safe to run again.
ALTER TABLE lessons ADD COLUMN IF NOT EXISTS drafted_by_assistant boolean NOT NULL DEFAULT false;
