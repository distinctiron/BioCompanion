-- Exercises tied to a Module or one Lesson, and Students' Attempts at them. Safe to run again.
-- options holds the Answer key (which option is marked right): it never leaves the server for a Student.
CREATE TABLE IF NOT EXISTS exercises (
  id uuid PRIMARY KEY,
  module_id uuid NOT NULL REFERENCES modules (id) ON DELETE CASCADE,
  lesson_id uuid REFERENCES lessons (id) ON DELETE CASCADE,
  title text NOT NULL,
  type text NOT NULL CHECK (type IN ('quick-check', 'multiple-choice', 'label-diagram', 'short-answer', 'ordering', 'visualization', 'simulation')),
  instructions text NOT NULL DEFAULT '',
  prompt text NOT NULL DEFAULT '',
  points integer NOT NULL DEFAULT 1,
  options jsonb NOT NULL DEFAULT '[]',
  correct_feedback text NOT NULL DEFAULT '',
  incorrect_feedback text NOT NULL DEFAULT '',
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS exercises_module ON exercises (module_id, created_at);
CREATE TABLE IF NOT EXISTS attempts (
  id uuid PRIMARY KEY,
  person_id uuid NOT NULL,
  exercise_id uuid NOT NULL REFERENCES exercises (id) ON DELETE CASCADE,
  answers jsonb NOT NULL,
  score integer NOT NULL CHECK (score BETWEEN 0 AND 100),
  results jsonb NOT NULL,
  reasoning text NOT NULL DEFAULT '',
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS attempts_person ON attempts (person_id, exercise_id, at);
