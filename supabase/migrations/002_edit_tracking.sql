-- Edit tracking for AI outputs (privacy-safe: no content stored)

-- Enums
CREATE TYPE source_type AS ENUM ('persona_impact', 'communication', 'change_analysis');
CREATE TYPE edit_type AS ENUM ('rewrite', 'addition', 'deletion', 'tone_adjustment');
CREATE TYPE regen_source_type AS ENUM ('persona_impact', 'communication');
CREATE TYPE reason_category AS ENUM ('too_generic', 'incorrect_details', 'wrong_tone', 'missing_information', 'other');

-- ai_output_edits: tracks behavioral patterns about what practitioners change
CREATE TABLE ai_output_edits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id),
  source_type source_type NOT NULL,
  source_id uuid NOT NULL,
  field_name text NOT NULL,
  edit_type edit_type NOT NULL,
  edit_magnitude float NOT NULL,
  time_to_edit_seconds int NOT NULL,
  content_actions jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ai_regenerations: tracks why users regenerate outputs
CREATE TABLE ai_regenerations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id),
  source_type regen_source_type NOT NULL,
  source_id uuid NOT NULL,
  reason_category reason_category NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX idx_edits_source ON ai_output_edits(source_type, source_id);
CREATE INDEX idx_edits_project ON ai_output_edits(project_id);
CREATE INDEX idx_edits_user ON ai_output_edits(user_id);
CREATE INDEX idx_regens_source ON ai_regenerations(source_type, source_id);
CREATE INDEX idx_regens_project ON ai_regenerations(project_id);
CREATE INDEX idx_regens_user ON ai_regenerations(user_id);

-- RLS
ALTER TABLE ai_output_edits ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_regenerations ENABLE ROW LEVEL SECURITY;

-- Users can only access edit rows linked to their own projects
CREATE POLICY "Users can view own edit tracking"
  ON ai_output_edits FOR SELECT
  USING (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));

CREATE POLICY "Users can insert own edit tracking"
  ON ai_output_edits FOR INSERT
  WITH CHECK (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));

CREATE POLICY "Users can view own regenerations"
  ON ai_regenerations FOR SELECT
  USING (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));

CREATE POLICY "Users can insert own regenerations"
  ON ai_regenerations FOR INSERT
  WITH CHECK (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));
