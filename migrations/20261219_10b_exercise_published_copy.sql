-- A Published Exercise keeps the copy Students see and are scored against (published, Answer key
-- included) apart from the Teacher's working copy (the other columns), as Lessons do. Safe to run again.
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS published jsonb;
UPDATE exercises
SET published = jsonb_build_object(
  'title', title, 'type', type, 'instructions', instructions, 'prompt', prompt, 'points', points,
  'options', options, 'correct_feedback', correct_feedback, 'incorrect_feedback', incorrect_feedback)
WHERE status = 'published' AND published IS NULL;
