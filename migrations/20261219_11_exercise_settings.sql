-- The settings of the types with several scored parts (questions, steps, labels): Answer key included, never sent to a Student. Safe to run again.
ALTER TABLE exercises ADD COLUMN IF NOT EXISTS settings jsonb NOT NULL DEFAULT '{}';
UPDATE exercises SET published = published || '{"settings": {}}'::jsonb WHERE published IS NOT NULL AND published->'settings' IS NULL;
