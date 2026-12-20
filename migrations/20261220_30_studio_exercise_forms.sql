-- The generation studio drafts each exercise type in its own form (choices, steps, labels, a model answer):
-- kept here as JSON beside the picture's code. Empty for a Visualization or a Simulation. Safe to run again.
ALTER TABLE studio_drafts ADD COLUMN IF NOT EXISTS exercise jsonb;
