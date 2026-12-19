-- When a Student first opened a Lesson, so Class progress can narrow to a period.
ALTER TABLE lesson_opens ADD COLUMN IF NOT EXISTS at timestamptz NOT NULL DEFAULT now();
