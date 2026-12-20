-- My account: when an unused Student account was warned that it will be deleted. Safe to run again.
ALTER TABLE people ADD COLUMN IF NOT EXISTS inactivity_warned_at timestamptz;
