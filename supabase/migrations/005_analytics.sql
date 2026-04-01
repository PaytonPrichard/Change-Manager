-- Project-level computed analytics

CREATE TABLE project_analytics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id),
  analytics_data jsonb NOT NULL DEFAULT '{}',
  computed_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_project_analytics_project ON project_analytics(project_id);
CREATE INDEX idx_project_analytics_user ON project_analytics(user_id);
-- Keep only the latest snapshot per project
CREATE UNIQUE INDEX idx_project_analytics_unique ON project_analytics(project_id);

ALTER TABLE project_analytics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own analytics"
  ON project_analytics FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users can upsert own analytics"
  ON project_analytics FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own analytics"
  ON project_analytics FOR UPDATE
  USING (user_id = auth.uid());
