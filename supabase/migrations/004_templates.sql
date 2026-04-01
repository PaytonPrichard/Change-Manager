-- Project templates

CREATE TABLE project_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id),
  name text NOT NULL,
  description text,
  category text NOT NULL DEFAULT 'custom',
  is_public boolean NOT NULL DEFAULT false,
  use_count int NOT NULL DEFAULT 0,
  template_data jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_templates_user ON project_templates(user_id);
CREATE INDEX idx_templates_category ON project_templates(category);
CREATE INDEX idx_templates_public ON project_templates(is_public) WHERE is_public = true;

-- RLS
ALTER TABLE project_templates ENABLE ROW LEVEL SECURITY;

-- Users can read all public templates plus their own private ones
CREATE POLICY "Users can read public and own templates"
  ON project_templates FOR SELECT
  USING (is_public = true OR user_id = auth.uid());

-- Users can only create their own templates
CREATE POLICY "Users can create own templates"
  ON project_templates FOR INSERT
  WITH CHECK (user_id = auth.uid());

-- Users can only update their own templates
CREATE POLICY "Users can update own templates"
  ON project_templates FOR UPDATE
  USING (user_id = auth.uid());

-- Users can only delete their own templates
CREATE POLICY "Users can delete own templates"
  ON project_templates FOR DELETE
  USING (user_id = auth.uid());
