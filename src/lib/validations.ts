import { z } from "zod";

// --- Enum schemas ---

export const changeTypeSchema = z.enum([
  "process",
  "technology",
  "structure",
  "mixed",
]);

export const dimensionTypeSchema = z.enum([
  "process",
  "technology",
  "structure",
]);

export const projectStatusSchema = z.enum(["draft", "active", "complete"]);

export const orgLevelSchema = z.enum([
  "executive",
  "senior",
  "middle",
  "frontline",
]);

export const impactLevelSchema = z.enum(["high", "medium", "low"]);

export const resistanceLikelihoodSchema = z.enum(["high", "medium", "low"]);

export const commTypeSchema = z.enum([
  "leadership",
  "manager_talking_points",
  "persona_faq",
  "timeline",
]);

export const toneSchema = z.enum(["formal", "conversational", "urgent"]);

export const exportFormatSchema = z.enum(["pdf", "docx", "pptx"]);

// --- Core data model schemas ---

export const projectSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  name: z.string().min(1),
  description: z.string(),
  change_type: changeTypeSchema,
  strategic_rationale: z.string(),
  timeline_start: z.string(),
  timeline_end: z.string(),
  status: projectStatusSchema,
  created_at: z.string(),
  updated_at: z.string(),
});

export const orgRoleSchema = z.object({
  id: z.string().uuid(),
  project_id: z.string().uuid(),
  title: z.string().min(1),
  department: z.string().min(1),
  level: orgLevelSchema,
  headcount: z.number().int().positive(),
  current_tools: z.array(z.string()),
  current_processes: z.string(),
  metadata: z.record(z.string(), z.unknown()),
  created_at: z.string(),
});

export const changeDimensionSchema = z.object({
  id: z.string().uuid(),
  project_id: z.string().uuid(),
  dimension_type: dimensionTypeSchema,
  current_state: z.string().min(1),
  future_state: z.string().min(1),
  affected_role_ids: z.array(z.string().uuid()),
  created_at: z.string(),
});

export const personaImpactSchema = z.object({
  id: z.string().uuid(),
  project_id: z.string().uuid(),
  role_id: z.string().uuid(),
  what_changes: z.string(),
  what_stays: z.string(),
  new_tools: z.array(z.string()),
  removed_processes: z.array(z.string()),
  new_processes: z.array(z.string()),
  training_needs: z.array(z.string()),
  impact_level: impactLevelSchema,
  resistance_likelihood: resistanceLikelihoodSchema,
  timeline_notes: z.string(),
  ai_generated: z.boolean(),
  user_edited: z.boolean(),
  created_at: z.string(),
});

export const communicationSchema = z.object({
  id: z.string().uuid(),
  project_id: z.string().uuid(),
  comm_type: commTypeSchema,
  target_audience: z.string(),
  tone: toneSchema,
  subject: z.string(),
  body: z.string(),
  ai_generated: z.boolean(),
  created_at: z.string(),
});

export const exportSchema = z.object({
  id: z.string().uuid(),
  project_id: z.string().uuid(),
  format: exportFormatSchema,
  file_url: z.string().url(),
  created_at: z.string(),
});

// --- Wizard form schemas (no id/timestamps, used for creation) ---

export const createProjectSchema = z.object({
  name: z.string().min(1, "Project name is required"),
  description: z.string().default(""),
  change_type: changeTypeSchema,
  strategic_rationale: z.string().default(""),
  timeline_start: z.string().default(""),
  timeline_end: z.string().default(""),
  status: projectStatusSchema.default("draft"),
});

export const createOrgRoleSchema = z.object({
  title: z.string().min(1, "Role title is required"),
  department: z.string().min(1, "Department is required"),
  level: orgLevelSchema,
  headcount: z.number().int().positive("Headcount must be at least 1"),
  current_tools: z.array(z.string()).default([]),
  current_processes: z.string().default(""),
  metadata: z.record(z.string(), z.unknown()).default({}),
});

export const createChangeDimensionSchema = z.object({
  dimension_type: dimensionTypeSchema,
  current_state: z.string().default(""),
  future_state: z.string().default(""),
  affected_role_ids: z.array(z.string().uuid()).default([]),
});

// --- Full wizard payload schema ---

export const createProjectPayloadSchema = z.object({
  project: createProjectSchema,
  roles: z.array(createOrgRoleSchema).default([]),
  changeDimensions: z.array(createChangeDimensionSchema).default([]),
});

// --- Playbook schemas ---

export const phaseTypeSchema = z.enum(["pre_change", "transition", "post_go_live"]);
export const phaseStatusSchema = z.enum(["upcoming", "active", "completed"]);
export const actionTypeSchema = z.enum(["communication", "training", "engagement", "manager_action", "milestone_check"]);
export const actionPrioritySchema = z.enum(["critical", "important", "nice_to_have"]);

export const playbookPhaseSchema = z.object({
  id: z.string().uuid(),
  project_id: z.string().uuid(),
  phase_type: phaseTypeSchema,
  name: z.string().min(1),
  description: z.string().default(""),
  start_date: z.string().nullable(),
  end_date: z.string().nullable(),
  status: phaseStatusSchema,
  sort_order: z.number().int(),
  created_at: z.string(),
});

export const playbookActionSchema = z.object({
  id: z.string().uuid(),
  phase_id: z.string().uuid(),
  project_id: z.string().uuid(),
  action_type: actionTypeSchema,
  title: z.string().min(1),
  description: z.string().default(""),
  target_audience: z.string().default(""),
  target_role_ids: z.array(z.string().uuid()).default([]),
  owner: z.string().default(""),
  due_date: z.string().nullable(),
  completed: z.boolean(),
  completed_at: z.string().nullable(),
  linked_communication_id: z.string().uuid().nullable(),
  linked_impact_id: z.string().uuid().nullable(),
  priority: actionPrioritySchema,
  ai_generated: z.boolean(),
  created_at: z.string(),
});

export const createPlaybookPhaseSchema = z.object({
  phase_type: phaseTypeSchema,
  name: z.string().min(1, "Phase name is required"),
  description: z.string().default(""),
  start_date: z.string().nullable().default(null),
  end_date: z.string().nullable().default(null),
  status: phaseStatusSchema.default("upcoming"),
  sort_order: z.number().int().default(0),
});

export const createPlaybookActionSchema = z.object({
  phase_id: z.string().uuid(),
  action_type: actionTypeSchema,
  title: z.string().min(1, "Action title is required"),
  description: z.string().default(""),
  target_audience: z.string().default(""),
  target_role_ids: z.array(z.string().uuid()).default([]),
  owner: z.string().default(""),
  due_date: z.string().nullable().default(null),
  priority: actionPrioritySchema.default("important"),
  linked_communication_id: z.string().uuid().nullable().default(null),
  linked_impact_id: z.string().uuid().nullable().default(null),
});

// --- AI response validation schemas ---

const changeTypeEnum = z.enum(["eliminated", "modified", "new"]);

export const changeCategorySchema = z.object({
  category: z.string(),
  description: z.string(),
  severity: impactLevelSchema,
});

export const processImpactSchema = z.object({
  process_name: z.string(),
  change_type: changeTypeEnum,
  description: z.string(),
});

export const technologyImpactSchema = z.object({
  system_name: z.string(),
  change_type: changeTypeEnum,
  description: z.string(),
});

export const structuralImpactSchema = z.object({
  area: z.string(),
  change_type: changeTypeEnum,
  description: z.string(),
});

export const riskSchema = z.object({
  risk: z.string(),
  likelihood: impactLevelSchema,
  impact: impactLevelSchema,
  mitigation_suggestion: z.string(),
});

export const adoptionBarrierSchema = z.object({
  barrier: z.string(),
  affected_groups: z.array(z.string()),
  recommended_approach: z.string(),
});

export const quickWinSchema = z.object({
  action: z.string(),
  impact: z.string(),
  effort_level: z.enum(["low", "medium", "high"]),
  timeline_days: z.number(),
});

export const changeAnalysisResponseSchema = z.object({
  change_categories: z.array(changeCategorySchema),
  process_impacts: z.array(processImpactSchema),
  technology_impacts: z.array(technologyImpactSchema),
  structural_impacts: z.array(structuralImpactSchema),
  key_risks: z.array(riskSchema),
  adoption_barriers: z.array(adoptionBarrierSchema),
  quick_wins: z.array(quickWinSchema),
});

export const resistanceTypeSchema = z.enum([
  "autonomy_loss",
  "skill_threat",
  "workload_fear",
  "identity_disruption",
  "trust_deficit",
  "unclear_benefit",
]);

export const roleMappingEntrySchema = z.object({
  role_id: z.string(),
  impact_level: impactLevelSchema,
  impact_reasoning: z.string().default(""),
  resistance_likelihood: resistanceLikelihoodSchema,
  resistance_reasoning: z.string().default(""),
  resistance_type: resistanceTypeSchema,
  primary_change_drivers: z.array(z.string()).default([]),
  recommended_engagement_approach: z.string().default(""),
});

export const roleMappingResponseSchema = z.object({
  role_mappings: z.array(roleMappingEntrySchema),
});

export const changeItemSchema = z.object({
  item: z.string(),
  description: z.string(),
  timing: z.string(),
});

export const staysItemSchema = z.object({
  item: z.string(),
  description: z.string(),
});

export const newToolSchema = z.object({
  tool_name: z.string(),
  purpose: z.string(),
  learning_curve: z.enum(["easy", "moderate", "steep"]),
});

export const removedProcessSchema = z.object({
  process: z.string(),
  reason_removed: z.string(),
  replacement: z.string(),
});

export const newProcessSchema = z.object({
  process: z.string(),
  description: z.string(),
  training_needed: z.boolean(),
});

export const trainingNeedSchema = z.object({
  skill: z.string(),
  urgency: z.enum(["immediate", "pre_launch", "ongoing"]),
  format_suggestion: z.string(),
});

export const timelinePhaseSchema = z.object({
  phase: z.string(),
  date_range: z.string(),
  what_happens: z.string(),
});

export const impactGenerationResponseSchema = z.object({
  summary: z.string().default(""),
  what_changes: z.array(changeItemSchema).default([]),
  what_stays_same: z.array(staysItemSchema).default([]),
  new_tools: z.array(newToolSchema).default([]),
  removed_processes: z.array(removedProcessSchema).default([]),
  new_processes: z.array(newProcessSchema).default([]),
  training_needs: z.array(trainingNeedSchema).default([]),
  day_in_the_life_before: z.string().default(""),
  day_in_the_life_after: z.string().default(""),
  timeline_notes: z.array(timelinePhaseSchema).default([]),
  key_message: z.string().default(""),
});

export const commsGenerationResponseSchema = z.object({
  subject: z.string(),
  body: z.string(),
  key_points: z.array(z.string()).default([]),
  call_to_action: z.string().default(""),
  suggested_delivery_method: z.string().default(""),
});

// --- Playbook AI response schema ---

export const playbookPhaseOutputSchema = z.object({
  phase_type: phaseTypeSchema,
  name: z.string(),
  description: z.string().default(""),
  start_date: z.string().nullable().default(null),
  end_date: z.string().nullable().default(null),
});

export const playbookActionOutputSchema = z.object({
  phase_type: phaseTypeSchema,
  action_type: actionTypeSchema,
  title: z.string(),
  description: z.string().default(""),
  target_audience: z.string().default("All employees"),
  owner: z.string().default("Change Lead"),
  due_date: z.string().nullable().default(null),
  priority: actionPrioritySchema.default("important"),
  linked_existing_comm_id: z.string().uuid().nullable().default(null),
});

export const playbookGenerationResponseSchema = z.object({
  phases: z.array(playbookPhaseOutputSchema),
  actions: z.array(playbookActionOutputSchema),
});
