-- The Assistant: Conversations a Student has had, and the limits on asking. Safe to run again.
-- Only text that passed the Guard is ever kept here.
CREATE TABLE IF NOT EXISTS conversations (
  id uuid PRIMARY KEY,
  person_id uuid NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  page_path text NOT NULL,
  page_label text NOT NULL,
  started_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS conversations_person ON conversations (person_id, updated_at DESC);
CREATE TABLE IF NOT EXISTS conversation_messages (
  id uuid PRIMARY KEY,
  conversation_id uuid NOT NULL REFERENCES conversations (id) ON DELETE CASCADE,
  seq bigserial,
  role text NOT NULL CHECK (role IN ('user', 'assistant')),
  content text NOT NULL,
  at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS conversation_messages_conversation ON conversation_messages (conversation_id, seq);
-- Messages sent today by each Student (the 50 a day limit), kept in the database because functions keep nothing between requests.
CREATE TABLE IF NOT EXISTS assistant_usage (
  person_id uuid NOT NULL REFERENCES people (id) ON DELETE CASCADE,
  day date NOT NULL,
  messages integer NOT NULL DEFAULT 0,
  PRIMARY KEY (person_id, day)
);
-- A Student's message being answered right now (one at a time).
CREATE TABLE IF NOT EXISTS assistant_busy (
  person_id uuid PRIMARY KEY REFERENCES people (id) ON DELETE CASCADE,
  since timestamptz NOT NULL
);
