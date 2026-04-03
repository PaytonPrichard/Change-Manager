// --- Enum union types ---

export type ChangeType = "process" | "technology" | "structure" | "mixed";

export type DimensionType = "process" | "technology" | "structure";

export type ProjectStatus = "draft" | "active" | "complete";

export type OrgLevel = "executive" | "senior" | "middle" | "frontline";

export type ImpactLevel = "high" | "medium" | "low";

export type ResistanceLikelihood = "high" | "medium" | "low";

export type CommType =
  | "leadership"
  | "manager_talking_points"
  | "persona_faq"
  | "timeline";

export type Tone = "formal" | "conversational" | "urgent";

export type ExportFormat = "pdf" | "docx" | "pptx";

// --- Core data model interfaces ---

export interface Project {
  id: string;
  user_id: string;
  name: string;
  description: string;
  change_type: ChangeType;
  strategic_rationale: string;
  timeline_start: string;
  timeline_end: string;
  status: ProjectStatus;
  created_at: string;
  updated_at: string;
}

export interface OrgRole {
  id: string;
  project_id: string;
  title: string;
  department: string;
  level: OrgLevel;
  headcount: number;
  current_tools: string[];
  current_processes: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface ChangeDimension {
  id: string;
  project_id: string;
  dimension_type: DimensionType;
  current_state: string;
  future_state: string;
  affected_role_ids: string[];
  created_at: string;
}

export interface PersonaImpact {
  id: string;
  project_id: string;
  role_id: string;
  what_changes: string;
  what_stays: string;
  new_tools: string[];
  removed_processes: string[];
  new_processes: string[];
  training_needs: string[];
  impact_level: ImpactLevel;
  resistance_likelihood: ResistanceLikelihood;
  timeline_notes: string;
  ai_generated: boolean;
  user_edited: boolean;
  created_at: string;
}

export interface Communication {
  id: string;
  project_id: string;
  comm_type: CommType;
  target_audience: string;
  tone: Tone;
  subject: string;
  body: string;
  ai_generated: boolean;
  created_at: string;
}

export interface Export {
  id: string;
  project_id: string;
  format: ExportFormat;
  file_url: string;
  created_at: string;
}

// --- Playbook types ---

export type PhaseType = "pre_change" | "transition" | "post_go_live";
export type PhaseStatus = "upcoming" | "active" | "completed";
export type ActionType = "communication" | "training" | "engagement" | "manager_action" | "milestone_check";
export type ActionPriority = "critical" | "important" | "nice_to_have";

export interface PlaybookPhase {
  id: string;
  project_id: string;
  phase_type: PhaseType;
  name: string;
  description: string;
  start_date: string | null;
  end_date: string | null;
  status: PhaseStatus;
  sort_order: number;
  created_at: string;
}

export interface PlaybookAction {
  id: string;
  phase_id: string;
  project_id: string;
  action_type: ActionType;
  title: string;
  description: string;
  target_audience: string;
  target_role_ids: string[];
  owner: string;
  due_date: string | null;
  completed: boolean;
  completed_at: string | null;
  linked_communication_id: string | null;
  linked_impact_id: string | null;
  priority: ActionPriority;
  ai_generated: boolean;
  created_at: string;
}

// --- Form-level types (no id, project_id, created_at) ---

export type CreateOrgRole = Omit<OrgRole, "id" | "project_id" | "created_at">;

export type CreateChangeDimension = Pick<
  ChangeDimension,
  "dimension_type" | "current_state" | "future_state"
>;

// --- Re-exports ---

export type {
  ChangeAnalysisRequest,
  ChangeAnalysisResponse,
  RoleMappingRequest,
  RoleMappingResponse,
  ImpactGenerationRequest,
  ImpactGenerationResponse,
  CommsGenerationRequest,
  CommsGenerationResponse,
} from "./ai";
