-- The shared Visualization library (files kept in the media store) and where each is placed in Lessons.
CREATE TABLE IF NOT EXISTS visualizations (
  id uuid PRIMARY KEY,
  title text NOT NULL,
  kind text NOT NULL CHECK (kind IN ('model', 'image', 'video')),
  content_type text NOT NULL,
  storage_key text NOT NULL,
  size bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS lesson_visualizations (
  lesson_id uuid NOT NULL REFERENCES lessons (id) ON DELETE CASCADE,
  visualization_id uuid NOT NULL REFERENCES visualizations (id) ON DELETE CASCADE,
  position integer NOT NULL,
  PRIMARY KEY (lesson_id, visualization_id)
);
