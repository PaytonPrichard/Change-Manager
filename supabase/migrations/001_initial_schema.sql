-- ============================================================
-- Shift — Initial Schema
-- Creates all core tables, enums, RLS policies, and indexes.
-- ============================================================

-- --------------------------------------------------------
-- 1. Custom enum types
-- --------------------------------------------------------

CREATE TYPE change_type AS ENUM ('process', 'technology', 'structure', 'mixed');
CREATE TYPE dimension_type AS ENUM ('process', 'technology', 'structure');
CREATE TYPE project_status AS ENUM ('draft', 'active', 'complete');
CREATE TYPE org_level AS ENUM ('executive', 'senior', 'middle', 'frontline');
CREATE TYPE impact_level AS ENUM ('high', 'medium', 'low');
CREATE TYPE resistance_level AS ENUM ('high', 'medium', 'low');
CREATE TYPE comm_type AS ENUM ('leadership', 'manager_talking_points', 'persona_faq', 'timeline');
CREATE TYPE tone_type AS ENUM ('formal', 'conversational', 'urgent');
CREATE TYPE export_format AS ENUM ('pdf', 'docx', 'pptx');

-- --------------------------------------------------------
-- 2. Helper: updated_at trigger
-- --------------------------------------------------------

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- --------------------------------------------------------
-- 3. Core tables
-- --------------------------------------------------------

-- projects
CREATE TABLE projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  change_type change_type NOT NULL,
  strategic_rationale text NOT NULL DEFAULT '',
  timeline_start date,
  timeline_end date,
  status project_status NOT NULL DEFAULT 'draft',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_projects_user ON projects(user_id);
CREATE INDEX idx_projects_status ON projects(status);

CREATE TRIGGER trg_projects_updated_at
  BEFORE UPDATE ON projects
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- org_roles
CREATE TABLE org_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  title text NOT NULL,
  department text NOT NULL,
  level org_level NOT NULL,
  headcount int NOT NULL DEFAULT 1,
  current_tools text[] NOT NULL DEFAULT '{}',
  current_processes text NOT NULL DEFAULT '',
  metadata jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_org_roles_project ON org_roles(project_id);

-- change_dimensions
CREATE TABLE change_dimensions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  dimension_type dimension_type NOT NULL,
  current_state text NOT NULL DEFAULT '',
  future_state text NOT NULL DEFAULT '',
  affected_role_ids uuid[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_change_dimensions_project ON change_dimensions(project_id);

-- persona_impacts
CREATE TABLE persona_impacts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES org_roles(id) ON DELETE CASCADE,
  what_changes text NOT NULL DEFAULT '',
  what_stays text NOT NULL DEFAULT '',
  new_tools text[] NOT NULL DEFAULT '{}',
  removed_processes text[] NOT NULL DEFAULT '{}',
  new_processes text[] NOT NULL DEFAULT '{}',
  training_needs text[] NOT NULL DEFAULT '{}',
  impact_level impact_level NOT NULL,
  resistance_likelihood resistance_level NOT NULL,
  timeline_notes text NOT NULL DEFAULT '',
  ai_generated boolean NOT NULL DEFAULT true,
  user_edited boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_persona_impacts_project ON persona_impacts(project_id);
CREATE INDEX idx_persona_impacts_role ON persona_impacts(role_id);

-- communications
CREATE TABLE communications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  comm_type comm_type NOT NULL,
  target_audience text NOT NULL DEFAULT '',
  tone tone_type NOT NULL,
  subject text NOT NULL DEFAULT '',
  body text NOT NULL DEFAULT '',
  ai_generated boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_communications_project ON communications(project_id);

-- exports
CREATE TABLE exports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  format export_format NOT NULL,
  file_url text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_exports_project ON exports(project_id);

-- --------------------------------------------------------
-- 4. Row Level Security
-- --------------------------------------------------------

-- projects: user owns their projects
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own projects"
  ON projects FOR SELECT
  USING (user_id = auth.uid());

CREATE POLICY "Users can create own projects"
  ON projects FOR INSERT
  WITH CHECK (user_id = auth.uid());

CREATE POLICY "Users can update own projects"
  ON projects FOR UPDATE
  USING (user_id = auth.uid());

CREATE POLICY "Users can delete own projects"
  ON projects FOR DELETE
  USING (user_id = auth.uid());

-- org_roles: access via project ownership
ALTER TABLE org_roles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own roles"
  ON org_roles FOR SELECT
  USING (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));

CREATE POLICY "Users can create own roles"
  ON org_roles FOR INSERT
  WITH CHECK (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));

CREATE POLICY "Users can update own roles"
  ON org_roles FOR UPDATE
  USING (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));

CREATE POLICY "Users can delete own roles"
  ON org_roles FOR DELETE
  USING (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));

-- change_dimensions: access via project ownership
ALTER TABLE change_dimensions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own dimensions"
  ON change_dimensions FOR SELECT
  USING (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));

CREATE POLICY "Users can create own dimensions"
  ON change_dimensions FOR INSERT
  WITH CHECK (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));

CREATE POLICY "Users can update own dimensions"
  ON change_dimensions FOR UPDATE
  USING (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));

CREATE POLICY "Users can delete own dimensions"
  ON change_dimensions FOR DELETE
  USING (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));

-- persona_impacts: access via project ownership
ALTER TABLE persona_impacts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own impacts"
  ON persona_impacts FOR SELECT
  USING (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));

CREATE POLICY "Users can create own impacts"
  ON persona_impacts FOR INSERT
  WITH CHECK (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));

CREATE POLICY "Users can update own impacts"
  ON persona_impacts FOR UPDATE
  USING (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));

CREATE POLICY "Users can delete own impacts"
  ON persona_impacts FOR DELETE
  USING (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));

-- communications: access via project ownership
ALTER TABLE communications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own communications"
  ON communications FOR SELECT
  USING (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));

CREATE POLICY "Users can create own communications"
  ON communications FOR INSERT
  WITH CHECK (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));

CREATE POLICY "Users can update own communications"
  ON communications FOR UPDATE
  USING (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));

CREATE POLICY "Users can delete own communications"
  ON communications FOR DELETE
  USING (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));

-- exports: access via project ownership
ALTER TABLE exports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own exports"
  ON exports FOR SELECT
  USING (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));

CREATE POLICY "Users can create own exports"
  ON exports FOR INSERT
  WITH CHECK (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));

CREATE POLICY "Users can delete own exports"
  ON exports FOR DELETE
  USING (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));
