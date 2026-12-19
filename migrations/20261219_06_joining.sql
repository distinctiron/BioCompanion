-- Joining the Class and Student sign-in. Safe to run again.

-- Join codes the Teacher has reset: an old Invite link says its code is no longer valid.
CREATE TABLE IF NOT EXISTS former_join_codes (
  code text PRIMARY KEY,
  replaced_at timestamptz NOT NULL DEFAULT now()
);

-- Wrong Join codes, per address (kept only as a hash), to refuse guessing.
CREATE TABLE IF NOT EXISTS join_code_misses (
  address_hash text NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS join_code_misses_address_at ON join_code_misses (address_hash, at);

-- Students sign in with a password; the Teacher never has one.
ALTER TABLE people ADD COLUMN IF NOT EXISTS password_hash text;

-- Password reset links: only a hash of the token is kept; each works once, for an hour.
CREATE TABLE IF NOT EXISTS password_resets (
  token_hash text PRIMARY KEY,
  person_id uuid NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  used boolean NOT NULL DEFAULT false
);
