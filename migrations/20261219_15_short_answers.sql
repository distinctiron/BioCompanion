ALTER TABLE exercises ADD COLUMN IF NOT EXISTS model_answer text NOT NULL DEFAULT '';
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS awaiting boolean NOT NULL DEFAULT false;
ALTER TABLE attempts ADD COLUMN IF NOT EXISTS ai_marked boolean NOT NULL DEFAULT false;
CREATE INDEX IF NOT EXISTS attempts_awaiting ON attempts (at) WHERE awaiting;
