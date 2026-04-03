-- Change management playbook: phases and actions

-- Enums
CREATE TYPE phase_type AS ENUM ('pre_change', 'transition', 'post_go_live');
CREATE TYPE phase_status AS ENUM ('upcoming', 'active', 'completed');
CREATE TYPE action_type AS ENUM ('communication', 'training', 'engagement', 'manager_action', 'milestone_check');
CREATE TYPE action_priority AS ENUM ('critical', 'important', 'nice_to_have');

-- Playbook phases
CREATE TABLE playbook_phases (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  phase_type phase_type NOT NULL,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  start_date date,
  end_date date,
  status phase_status NOT NULL DEFAULT 'upcoming',
  sort_order int NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_playbook_phases_project ON playbook_phases(project_id);
CREATE INDEX idx_playbook_phases_sort ON playbook_phases(project_id, sort_order);

-- Playbook actions
CREATE TABLE playbook_actions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phase_id uuid NOT NULL REFERENCES playbook_phases(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
  action_type action_type NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  target_audience text NOT NULL DEFAULT '',
  target_role_ids uuid[] NOT NULL DEFAULT '{}',
  owner text NOT NULL DEFAULT '',
  due_date date,
  completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  linked_communication_id uuid REFERENCES communications(id) ON DELETE SET NULL,
  linked_impact_id uuid REFERENCES persona_impacts(id) ON DELETE SET NULL,
  priority action_priority NOT NULL DEFAULT 'important',
  ai_generated boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX idx_playbook_actions_phase ON playbook_actions(phase_id);
CREATE INDEX idx_playbook_actions_project ON playbook_actions(project_id);
CREATE INDEX idx_playbook_actions_due ON playbook_actions(due_date);

-- RLS
ALTER TABLE playbook_phases ENABLE ROW LEVEL SECURITY;
ALTER TABLE playbook_actions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own playbook phases"
  ON playbook_phases FOR SELECT
  USING (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));

CREATE POLICY "Users can manage own playbook phases"
  ON playbook_phases FOR ALL
  USING (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));

CREATE POLICY "Users can view own playbook actions"
  ON playbook_actions FOR SELECT
  USING (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));

CREATE POLICY "Users can manage own playbook actions"
  ON playbook_actions FOR ALL
  USING (project_id IN (SELECT id FROM projects WHERE user_id = auth.uid()));
