-- Everyone who can sign in: Students and the one Teacher.
CREATE TABLE IF NOT EXISTS people (
  id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE,
  name text NOT NULL,
  role text NOT NULL CHECK (role IN ('Student', 'Teacher')),
  language text NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'da')),
  seeded boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
