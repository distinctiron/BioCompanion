-- Visualization-based Exercises on a 3D model: whether Students can rotate the model. Kept in the
-- published copy too, so a change reaches Students when the Exercise is published again. Safe to run again.
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS rotate boolean NOT NULL DEFAULT false;
UPDATE exercises
SET published = published || jsonb_build_object('rotate', rotate)
WHERE published IS NOT NULL AND NOT (published ? 'rotate');
