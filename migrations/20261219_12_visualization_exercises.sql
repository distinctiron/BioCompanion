-- Visualization-based Exercises: the Visualization chosen, the area the Teacher marked on it (the
-- Answer key for the click: fractions of the picture, never sent to a Student) and the questions
-- placed beside it (true or false, or pick one, each with its right answer marked). Safe to run again.
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS visualization_id uuid;
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS area jsonb;
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS questions jsonb NOT NULL DEFAULT '[]';
UPDATE exercises
SET published = published || jsonb_build_object('visualization_id', visualization_id, 'area', area, 'questions', questions)
WHERE published IS NOT NULL AND NOT (published ? 'questions');
