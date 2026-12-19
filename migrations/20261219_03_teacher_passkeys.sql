-- The Teacher's passkeys, the links that let a new one be registered, and the challenges
-- a sign-in or registration answers. Safe to run again.

-- A passkey: its credential id and public key only. There is no password anywhere.
CREATE TABLE IF NOT EXISTS passkeys (
  id uuid PRIMARY KEY,
  person_id uuid NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  credential_id text NOT NULL UNIQUE,
  public_key text NOT NULL,
  counter bigint NOT NULL DEFAULT 0,
  transports text NOT NULL DEFAULT '',
  name text NOT NULL,
  created_at timestamptz NOT NULL,
  last_used_at timestamptz
);

-- Setup and recovery links: single use, with an end. Only a hash of the token is kept.
CREATE TABLE IF NOT EXISTS teacher_links (
  id uuid PRIMARY KEY,
  person_id uuid NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  purpose text NOT NULL CHECK (purpose IN ('setup', 'recovery')),
  token_hash text NOT NULL UNIQUE,
  created_at timestamptz NOT NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);
-- The first-start setup link is sent once.
CREATE UNIQUE INDEX IF NOT EXISTS teacher_links_one_setup ON teacher_links (person_id) WHERE purpose = 'setup';
CREATE INDEX IF NOT EXISTS teacher_links_recent ON teacher_links (purpose, created_at);

-- A WebAuthn challenge handed out, answered once.
CREATE TABLE IF NOT EXISTS passkey_challenges (
  challenge text PRIMARY KEY,
  purpose text NOT NULL CHECK (purpose IN ('register', 'sign-in')),
  person_id uuid REFERENCES people (id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
