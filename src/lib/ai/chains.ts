import { createClient } from "@/lib/supabase/server";
import { callClaude, type ClaudeResponse } from "./client";
import { getPromptVersion } from "./prompt-registry";
import {
  buildChangeAnalysisPrompt,
  buildRoleMappingPrompt,
  buildImpactGenerationPrompt,
  buildCommsGenerationPrompt,
  type PromptOverrides,
} from "./prompts";
import {
  parseChangeAnalysis,
  parseRoleMapping,
  parseImpactGeneration,
  parseCommsGeneration,
} from "./parsers";
import type { Project, OrgRole, ChangeDimension, CommType, Tone } from "@/types";
import type {
  ChangeAnalysisResponse,
  RoleMappingEntry,
  ImpactGenerationResponse,
  CommsGenerationResponse,
} from "@/types/ai";

// ---------------------------------------------------------------------------
// Progress reporting
// ---------------------------------------------------------------------------

export type AnalysisStep =
  | { step: "analyzing_change" }
  | { step: "mapping_roles" }
  | { step: "generating_impact"; roleName: string; current: number; total: number }
  | { step: "complete" }
  | { step: "error"; message: string };

export type ProgressCallback = (status: AnalysisStep) => void;

// ---------------------------------------------------------------------------
// Result types
// ---------------------------------------------------------------------------

export interface AnalyzeProjectResult {
  changeAnalysis: ChangeAnalysisResponse;
  roleMappings: RoleMappingEntry[];
  impacts: {
    roleId: string;
    roleTitle: string;
    success: boolean;
    error?: string;
  }[];
}

// ---------------------------------------------------------------------------
// Helper: build generation_metadata from a ClaudeResponse
// ---------------------------------------------------------------------------

function buildGenMeta(
  res: ClaudeResponse,
  promptType: string,
  overrides?: PromptOverrides
) {
  return {
    prompt_version: getPromptVersion(promptType),
    model: res.model,
    input_tokens: res.inputTokens,
    output_tokens: res.outputTokens,
    latency_ms: res.latencyMs,
    ...(overrides ? { prompt_overrides: overrides } : {}),
  };
}

/**
 * Fetch prompt_overrides from the template that was used to create this project.
 * Returns undefined if no template was used or no overrides exist.
 */
async function fetchPromptOverrides(
  supabase: Awaited<ReturnType<typeof createClient>>,
  projectId: string
): Promise<PromptOverrides | undefined> {
  // Check if this project was created from a template by looking at
  // the project_templates table for a matching template_data
  // For now, we look for any template that was recently used,
  // or we could store template_id on the project. Since we don't have
  // that column yet, we check the metadata on the project.
  // Simplified: check all user's templates for prompt_overrides
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return undefined;

  const { data: templates } = await supabase
    .from("project_templates")
    .select("template_data")
    .eq("user_id", user.id)
    .not("template_data->prompt_overrides", "eq", "{}")
    .limit(1);

  if (!templates || templates.length === 0) return undefined;

  const overrides = (templates[0].template_data as Record<string, unknown>)
    .prompt_overrides as PromptOverrides | undefined;

  if (
    !overrides ||
    (!overrides.additional_system_context &&
      !overrides.industry_context &&
      !overrides.methodology_preferences)
  ) {
    return undefined;
  }

  return overrides;
}

// ---------------------------------------------------------------------------
// analyzeProject — full 3-step chain
// ---------------------------------------------------------------------------

export async function analyzeProject(
  projectId: string,
  onProgress?: ProgressCallback,
  signal?: AbortSignal
): Promise<AnalyzeProjectResult> {
  const supabase = await createClient();

  // --- Fetch project data ---

  const { data: project, error: projectErr } = await supabase
    .from("projects")
    .select("*")
    .eq("id", projectId)
    .single();

  if (projectErr || !project) {
    throw new Error(`Project not found: ${projectErr?.message}`);
  }

  const { data: roles, error: rolesErr } = await supabase
    .from("org_roles")
    .select("*")
    .eq("project_id", projectId);

  if (rolesErr || !roles || roles.length === 0) {
    throw new Error(`No roles found: ${rolesErr?.message}`);
  }

  const { data: dimensions, error: dimsErr } = await supabase
    .from("change_dimensions")
    .select("*")
    .eq("project_id", projectId);

  if (dimsErr || !dimensions || dimensions.length === 0) {
    throw new Error(`No change dimensions found: ${dimsErr?.message}`);
  }

  const typedProject = project as Project;
  const typedRoles = roles as OrgRole[];
  const typedDimensions = dimensions as ChangeDimension[];

  // Fetch template prompt overrides if available
  const overrides = await fetchPromptOverrides(supabase, projectId);

  // --- Step 1: Change Analysis ---

  checkAborted(signal);
  onProgress?.({ step: "analyzing_change" });

  const analysisPrompt = buildChangeAnalysisPrompt(typedProject, typedDimensions, overrides);
  const analysisRes = await callClaude(analysisPrompt.system, analysisPrompt.user, { signal });
  const changeAnalysis = parseChangeAnalysis(analysisRes.content);

  await supabase
    .from("projects")
    .update({
      status: "active",
      change_analysis_data: changeAnalysis as unknown as Record<string, unknown>,
    })
    .eq("id", projectId);

  // --- Step 2: Role Mapping ---

  checkAborted(signal);
  onProgress?.({ step: "mapping_roles" });

  const mappingPrompt = buildRoleMappingPrompt(typedRoles, changeAnalysis, overrides);
  const mappingRes = await callClaude(mappingPrompt.system, mappingPrompt.user, { signal });
  const roleMappingResponse = parseRoleMapping(mappingRes.content);
  const roleMappings = roleMappingResponse.role_mappings;

  // Build a lookup for the next step
  const mappingByRoleId = new Map<string, RoleMappingEntry>();
  for (const mapping of roleMappings) {
    mappingByRoleId.set(mapping.role_id, mapping);

    await supabase
      .from("org_roles")
      .update({
        metadata: {
          impact_level: mapping.impact_level,
          impact_reasoning: mapping.impact_reasoning,
          resistance_likelihood: mapping.resistance_likelihood,
          resistance_reasoning: mapping.resistance_reasoning,
          resistance_type: mapping.resistance_type,
          primary_change_drivers: mapping.primary_change_drivers,
          recommended_engagement_approach: mapping.recommended_engagement_approach,
        },
      })
      .eq("id", mapping.role_id);
  }

  // --- Step 3: Impact Generation (parallelized, max 3 concurrent) ---

  const impactResults: AnalyzeProjectResult["impacts"] = [];
  const CONCURRENCY = 3;

  for (let i = 0; i < typedRoles.length; i += CONCURRENCY) {
    checkAborted(signal);

    const batch = typedRoles.slice(i, i + CONCURRENCY);
    const batchPromises = batch.map(async (role, batchIdx) => {
      const globalIdx = i + batchIdx;
      onProgress?.({
        step: "generating_impact",
        roleName: role.title,
        current: globalIdx + 1,
        total: typedRoles.length,
      });

      const mapping = mappingByRoleId.get(role.id);
      if (!mapping) {
        impactResults.push({
          roleId: role.id,
          roleTitle: role.title,
          success: false,
          error: "No role mapping found — skipped",
        });
        return;
      }

      try {
        const impactPrompt = buildImpactGenerationPrompt(
          typedProject,
          role,
          changeAnalysis,
          mapping,
          overrides
        );
        const impactRes = await callClaude(
          impactPrompt.system,
          impactPrompt.user,
          { signal }
        );
        const impact = parseImpactGeneration(impactRes.content);

        await insertPersonaImpact(
          supabase,
          projectId,
          role.id,
          impact,
          mapping,
          impactRes,
          overrides
        );

        impactResults.push({
          roleId: role.id,
          roleTitle: role.title,
          success: true,
        });
      } catch (err) {
        const message = err instanceof Error ? err.message : "Unknown error";
        console.error(`[ai] Impact generation failed for ${role.title}:`, message);
        impactResults.push({
          roleId: role.id,
          roleTitle: role.title,
          success: false,
          error: message,
        });
      }
    });

    await Promise.all(batchPromises);
  }

  onProgress?.({ step: "complete" });

  return { changeAnalysis, roleMappings, impacts: impactResults };
}

// ---------------------------------------------------------------------------
// generateCommunication — standalone comms generation
// ---------------------------------------------------------------------------

export async function generateCommunication(
  projectId: string,
  targetAudience: string,
  tone: Tone,
  commType: CommType,
  roleId?: string
): Promise<CommsGenerationResponse & { id: string }> {
  const supabase = await createClient();

  // Fetch project
  const { data: project, error: projectErr } = await supabase
    .from("projects")
    .select("*")
    .eq("id", projectId)
    .single();

  if (projectErr || !project) {
    throw new Error(`Project not found: ${projectErr?.message}`);
  }

  // Optionally fetch persona impact for context
  let impacts: ImpactGenerationResponse | undefined;
  if (roleId) {
    const { data: impactRow } = await supabase
      .from("persona_impacts")
      .select("*")
      .eq("project_id", projectId)
      .eq("role_id", roleId)
      .single();

    if (impactRow) {
      impacts = {
        summary: "",
        what_changes: safeJsonParse(impactRow.what_changes, []),
        what_stays_same: safeJsonParse(impactRow.what_stays, []),
        new_tools: (impactRow.new_tools ?? []).map((t: string) => ({
          tool_name: t,
          purpose: "",
          learning_curve: "moderate" as const,
        })),
        removed_processes: (impactRow.removed_processes ?? []).map(
          (p: string) => ({ process: p, reason_removed: "", replacement: "" })
        ),
        new_processes: (impactRow.new_processes ?? []).map((p: string) => ({
          process: p,
          description: "",
          training_needed: false,
        })),
        training_needs: (impactRow.training_needs ?? []).map((s: string) => ({
          skill: s,
          urgency: "ongoing" as const,
          format_suggestion: "",
        })),
        day_in_the_life_before: "",
        day_in_the_life_after: "",
        timeline_notes: [],
        key_message: "",
      };
    }
  }

  // Fetch template overrides if available
  const overrides = await fetchPromptOverrides(supabase, projectId);

  const prompt = buildCommsGenerationPrompt(
    project as Project,
    targetAudience,
    tone,
    commType,
    impacts,
    overrides
  );

  const commsRes = await callClaude(prompt.system, prompt.user);
  const result = parseCommsGeneration(commsRes.content);

  const genMeta = buildGenMeta(commsRes, "comms_generation", overrides);

  const { data: comm, error: commErr } = await supabase
    .from("communications")
    .insert({
      project_id: projectId,
      comm_type: commType,
      target_audience: targetAudience,
      tone,
      subject: result.subject,
      body: result.body,
      ai_generated: true,
      prompt_version: genMeta.prompt_version,
      generation_metadata: genMeta,
    })
    .select("id")
    .single();

  if (commErr || !comm) {
    throw new Error(`Failed to save communication: ${commErr?.message}`);
  }

  return { ...result, id: comm.id };
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

async function insertPersonaImpact(
  supabase: Awaited<ReturnType<typeof createClient>>,
  projectId: string,
  roleId: string,
  impact: ImpactGenerationResponse,
  mapping: RoleMappingEntry,
  claudeRes: ClaudeResponse,
  overrides?: PromptOverrides
) {
  const genMeta = buildGenMeta(claudeRes, "impact_generation", overrides);

  const { error } = await supabase.from("persona_impacts").insert({
    project_id: projectId,
    role_id: roleId,
    what_changes: JSON.stringify(impact.what_changes),
    what_stays: JSON.stringify(impact.what_stays_same),
    new_tools: impact.new_tools.map((t) => t.tool_name),
    removed_processes: impact.removed_processes.map((p) => p.process),
    new_processes: impact.new_processes.map((p) => p.process),
    training_needs: impact.training_needs.map((t) => t.skill),
    impact_level: mapping.impact_level,
    resistance_likelihood: mapping.resistance_likelihood,
    timeline_notes: JSON.stringify(impact.timeline_notes),
    ai_generated: true,
    user_edited: false,
    prompt_version: genMeta.prompt_version,
    generation_metadata: genMeta,
  });

  if (error) {
    throw new Error(`Failed to insert persona impact: ${error.message}`);
  }
}

function checkAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new Error("Analysis was cancelled");
  }
}

function safeJsonParse<T>(value: unknown, fallback: T): T {
  if (typeof value !== "string") return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}
