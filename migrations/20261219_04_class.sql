-- The one Class: its Join code and whether joining is open.
CREATE TABLE IF NOT EXISTS class (
  only_one boolean PRIMARY KEY DEFAULT true CHECK (only_one),
  name text NOT NULL,
  level text NOT NULL,
  join_code text NOT NULL,
  joining_closes_on date,
  joining_closed boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
