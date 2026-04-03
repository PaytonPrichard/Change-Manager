import type {
  CommType,
  ImpactLevel,
  OrgRole,
  ResistanceLikelihood,
  Tone,
  ChangeDimension,
} from "./index";

// --- Step 1: Change Analysis ---

export interface ChangeAnalysisRequest {
  project_description: string;
  strategic_rationale: string;
  change_dimensions: Pick<
    ChangeDimension,
    "dimension_type" | "current_state" | "future_state"
  >[];
}

export interface ChangeCategory {
  category: string;
  description: string;
  severity: ImpactLevel;
}

export interface ProcessImpact {
  process_name: string;
  change_type: "eliminated" | "modified" | "new";
  description: string;
}

export interface TechnologyImpact {
  system_name: string;
  change_type: "eliminated" | "modified" | "new";
  description: string;
}

export interface StructuralImpact {
  area: string;
  change_type: "eliminated" | "modified" | "new";
  description: string;
}

export interface Risk {
  risk: string;
  likelihood: ImpactLevel;
  impact: ImpactLevel;
  mitigation_suggestion: string;
}

export interface AdoptionBarrier {
  barrier: string;
  affected_groups: string[];
  recommended_approach: string;
}

export interface QuickWin {
  action: string;
  impact: string;
  effort_level: "low" | "medium" | "high";
  timeline_days: number;
}

export interface ChangeAnalysisResponse {
  change_categories: ChangeCategory[];
  process_impacts: ProcessImpact[];
  technology_impacts: TechnologyImpact[];
  structural_impacts: StructuralImpact[];
  key_risks: Risk[];
  adoption_barriers: AdoptionBarrier[];
  quick_wins: QuickWin[];
}

// --- Step 2: Role Mapping ---

export interface RoleMappingRequest {
  roles: Pick<OrgRole, "id" | "title" | "department" | "level" | "headcount">[];
  change_analysis: ChangeAnalysisResponse;
}

export type ResistanceType =
  | "autonomy_loss"
  | "skill_threat"
  | "workload_fear"
  | "identity_disruption"
  | "trust_deficit"
  | "unclear_benefit";

export interface RoleMappingEntry {
  role_id: string;
  impact_level: ImpactLevel;
  impact_reasoning: string;
  resistance_likelihood: ResistanceLikelihood;
  resistance_reasoning: string;
  resistance_type: ResistanceType;
  primary_change_drivers: string[];
  recommended_engagement_approach: string;
}

export interface RoleMappingResponse {
  role_mappings: RoleMappingEntry[];
}

// --- Step 3: Impact Generation ---

export interface ImpactGenerationRequest {
  role: Pick<
    OrgRole,
    "id" | "title" | "department" | "level" | "headcount" | "current_tools" | "current_processes"
  >;
  change_analysis: ChangeAnalysisResponse;
  role_mapping: RoleMappingEntry;
}

export interface ChangeItem {
  item: string;
  description: string;
  timing: string;
}

export interface StaysItem {
  item: string;
  description: string;
}

export interface NewTool {
  tool_name: string;
  purpose: string;
  learning_curve: "easy" | "moderate" | "steep";
}

export interface RemovedProcess {
  process: string;
  reason_removed: string;
  replacement: string;
}

export interface NewProcess {
  process: string;
  description: string;
  training_needed: boolean;
}

export interface TrainingNeed {
  skill: string;
  urgency: "immediate" | "pre_launch" | "ongoing";
  format_suggestion: string;
}

export interface TimelinePhase {
  phase: string;
  date_range: string;
  what_happens: string;
}

export interface ImpactGenerationResponse {
  summary: string;
  what_changes: ChangeItem[];
  what_stays_same: StaysItem[];
  new_tools: NewTool[];
  removed_processes: RemovedProcess[];
  new_processes: NewProcess[];
  training_needs: TrainingNeed[];
  day_in_the_life_before: string;
  day_in_the_life_after: string;
  timeline_notes: TimelinePhase[];
  key_message: string;
}

// --- Step 4: Communication Generation ---

export interface CommsGenerationRequest {
  project_name: string;
  project_description: string;
  strategic_rationale: string;
  target_audience: string;
  comm_type: CommType;
  tone: Tone;
  change_analysis: ChangeAnalysisResponse;
}

export interface DateValidationFlag {
  dateFound: string;
  location: string;
  issue: "before_start" | "after_end" | "unverifiable";
}

export interface DateValidationResult {
  isValid: boolean;
  flaggedDates: DateValidationFlag[];
}

export interface CommsGenerationResponse {
  subject: string;
  body: string;
  key_points: string[];
  call_to_action: string;
  suggested_delivery_method: string;
  _dateValidation?: DateValidationResult;
}

// --- Step 5: Playbook Generation ---

export interface PlaybookPhaseOutput {
  phase_type: "pre_change" | "transition" | "post_go_live";
  name: string;
  description: string;
  start_date: string | null;
  end_date: string | null;
}

export interface PlaybookActionOutput {
  phase_type: "pre_change" | "transition" | "post_go_live";
  action_type: "communication" | "training" | "engagement" | "manager_action" | "milestone_check";
  title: string;
  description: string;
  target_audience: string;
  owner: string;
  due_date: string | null;
  priority: "critical" | "important" | "nice_to_have";
  linked_existing_comm_id: string | null;
}

export interface PlaybookGenerationResponse {
  phases: PlaybookPhaseOutput[];
  actions: PlaybookActionOutput[];
}
