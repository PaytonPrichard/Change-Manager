import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { callClaude } from "@/lib/ai/client";
import {
  buildChangeAnalysisPrompt,
  buildRoleMappingPrompt,
  buildImpactGenerationPrompt,
  type PromptOverrides,
} from "@/lib/ai/prompts";
import {
  parseChangeAnalysis,
  parseRoleMapping,
  parseImpactGeneration,
} from "@/lib/ai/parsers";
import { getPromptVersion } from "@/lib/ai/prompt-registry";
import type { Project, OrgRole, ChangeDimension } from "@/types";
import type { RoleMappingEntry } from "@/types/ai";

const inputSchema = z.object({
  projectId: z.string().uuid(),
  roleId: z.string().uuid(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = inputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { projectId, roleId } = parsed.data;
    const supabase = await createClient();

    // Auth
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();
    if (authErr || !user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Fetch project
    const { data: project, error: projectErr } = await supabase
      .from("projects")
      .select("*")
      .eq("id", projectId)
      .single();
    if (projectErr || !project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    // Fetch the specific role
    const { data: role, error: roleErr } = await supabase
      .from("org_roles")
      .select("*")
      .eq("id", roleId)
      .eq("project_id", projectId)
      .single();
    if (roleErr || !role) {
      return NextResponse.json({ error: "Role not found" }, { status: 404 });
    }

    // Fetch all roles and dimensions for the analysis prompts
    const { data: allRoles } = await supabase
      .from("org_roles")
      .select("*")
      .eq("project_id", projectId);

    const { data: dimensions } = await supabase
      .from("change_dimensions")
      .select("*")
      .eq("project_id", projectId);

    if (!allRoles?.length || !dimensions?.length) {
      return NextResponse.json(
        { error: "Project is missing roles or change dimensions" },
        { status: 400 }
      );
    }

    const typedProject = project as Project;
    const typedRole = role as OrgRole;
    const typedAllRoles = allRoles as OrgRole[];
    const typedDimensions = dimensions as ChangeDimension[];

    // Fetch template prompt overrides if available
    let overrides: PromptOverrides | undefined;
    const { data: templates } = await supabase
      .from("project_templates")
      .select("template_data")
      .eq("user_id", user.id)
      .not("template_data->prompt_overrides", "eq", "{}")
      .limit(1);
    if (templates?.[0]) {
      const po = (templates[0].template_data as Record<string, unknown>)
        .prompt_overrides as PromptOverrides | undefined;
      if (po?.additional_system_context || po?.industry_context || po?.methodology_preferences) {
        overrides = po;
      }
    }

    // Always run change analysis — needed for the impact prompt context
    const analysisPrompt = buildChangeAnalysisPrompt(typedProject, typedDimensions, overrides);
    const analysisRes = await callClaude(analysisPrompt.system, analysisPrompt.user);
    const changeAnalysis = parseChangeAnalysis(analysisRes.content);

    // Check if we have a cached role mapping in metadata
    let mapping: RoleMappingEntry | undefined;
    const meta = typedRole.metadata as Record<string, unknown> | null;
    if (meta?.impact_level && meta?.resistance_type) {
      mapping = {
        role_id: roleId,
        impact_level: meta.impact_level as RoleMappingEntry["impact_level"],
        impact_reasoning: (meta.impact_reasoning as string) ?? "",
        resistance_likelihood:
          meta.resistance_likelihood as RoleMappingEntry["resistance_likelihood"],
        resistance_reasoning: (meta.resistance_reasoning as string) ?? "",
        resistance_type: meta.resistance_type as RoleMappingEntry["resistance_type"],
        primary_change_drivers:
          (meta.primary_change_drivers as string[]) ?? [],
        recommended_engagement_approach:
          (meta.recommended_engagement_approach as string) ?? "",
      };
    }

    // If no cached mapping, run role mapping using the analysis we already have
    if (!mapping) {
      const mappingPrompt = buildRoleMappingPrompt(typedAllRoles, changeAnalysis, overrides);
      const mappingRes = await callClaude(mappingPrompt.system, mappingPrompt.user);
      const mappingResponse = parseRoleMapping(mappingRes.content);

      mapping = mappingResponse.role_mappings.find((m) => m.role_id === roleId);
      if (!mapping) {
        return NextResponse.json(
          { error: "AI could not map this role" },
          { status: 500 }
        );
      }
    }

    // Generate the impact
    const impactPrompt = buildImpactGenerationPrompt(
      typedProject,
      typedRole,
      changeAnalysis,
      mapping,
      overrides
    );
    const impactRes = await callClaude(impactPrompt.system, impactPrompt.user);
    const impact = parseImpactGeneration(impactRes.content);

    const genMeta = {
      prompt_version: getPromptVersion("impact_generation"),
      model: impactRes.model,
      input_tokens: impactRes.inputTokens,
      output_tokens: impactRes.outputTokens,
      latency_ms: impactRes.latencyMs,
      ...(overrides ? { prompt_overrides: overrides } : {}),
    };

    // Upsert: delete existing impact for this role, then insert new one
    await supabase
      .from("persona_impacts")
      .delete()
      .eq("project_id", projectId)
      .eq("role_id", roleId);

    const { data: newImpact, error: insertErr } = await supabase
      .from("persona_impacts")
      .insert({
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
      })
      .select("*")
      .single();

    if (insertErr || !newImpact) {
      return NextResponse.json(
        { error: "Failed to save impact", details: insertErr?.message },
        { status: 500 }
      );
    }

    return NextResponse.json({ impact: newImpact, aiOutput: impact }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
