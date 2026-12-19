-- Lessons: written text in a Module, Draft until published. A Published Lesson keeps the
-- text Students read (published_*) apart from the Teacher's working copy (title, body).
CREATE TABLE IF NOT EXISTS lessons (
  id uuid PRIMARY KEY,
  module_id uuid NOT NULL REFERENCES modules (id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  position integer NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  published_title text,
  published_body text
);
CREATE INDEX IF NOT EXISTS lessons_module ON lessons (module_id, position);
-- Which Student has opened which Lesson (a Lesson with no Exercises is Done once opened).
CREATE TABLE IF NOT EXISTS lesson_opens (
  person_id uuid NOT NULL,
  lesson_id uuid NOT NULL REFERENCES lessons (id) ON DELETE CASCADE,
  PRIMARY KEY (person_id, lesson_id)
);
