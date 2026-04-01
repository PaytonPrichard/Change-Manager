import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { ImpactsView, type ImpactsViewProps } from "@/components/impact/impacts-view";
import type { ImpactCardData } from "@/components/impact/impact-card";
import type { HeatmapRole } from "@/components/heatmap/stakeholder-heatmap";
import type { ImpactLevel, ResistanceLikelihood } from "@/types";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function ImpactsPage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();

  // Verify project exists
  const { data: project, error: projectErr } = await supabase
    .from("projects")
    .select("id, name")
    .eq("id", id)
    .single();

  if (projectErr || !project) {
    notFound();
  }

  // Fetch roles with metadata
  const { data: roles } = await supabase
    .from("org_roles")
    .select("*")
    .eq("project_id", id)
    .order("title");

  // Fetch persona impacts
  const { data: impacts } = await supabase
    .from("persona_impacts")
    .select("*")
    .eq("project_id", id);

  const roleMap = new Map(
    (roles ?? []).map((r) => [r.id, r])
  );

  const impactList = impacts ?? [];

  // Total people
  const totalPeople = (roles ?? []).reduce(
    (sum: number, r: { headcount: number }) => sum + r.headcount,
    0
  );

  // Build ImpactCardData from DB rows
  const cards: ImpactCardData[] = impactList.map((imp) => {
    const role = roleMap.get(imp.role_id);
    const meta = (role?.metadata ?? {}) as Record<string, unknown>;

    return {
      id: imp.id,
      roleId: imp.role_id,
      roleTitle: role?.title ?? "Unknown role",
      department: role?.department ?? "",
      headcount: role?.headcount ?? 0,
      impactLevel: imp.impact_level as ImpactLevel,
      resistanceLikelihood: imp.resistance_likelihood as ResistanceLikelihood,
      resistanceType: (meta.resistance_type as string) ?? "",
      summary: extractSummary(imp.what_changes),
      keyMessage: extractKeyMessage(imp.timeline_notes),
      whatChanges: safeJsonParse(imp.what_changes, []),
      whatStaysSame: safeJsonParse(imp.what_stays, []),
      newTools: (imp.new_tools ?? []).map((t: string) => ({
        tool_name: t,
        purpose: "",
        learning_curve: "moderate",
      })),
      removedProcesses: (imp.removed_processes ?? []).map((p: string) => ({
        process: p,
        reason_removed: "",
        replacement: "",
      })),
      newProcesses: (imp.new_processes ?? []).map((p: string) => ({
        process: p,
        description: "",
        training_needed: false,
      })),
      trainingNeeds: (imp.training_needs ?? []).map((s: string) => ({
        skill: s,
        urgency: "ongoing",
        format_suggestion: "",
      })),
      dayBefore: "",
      dayAfter: "",
      timelineNotes: safeJsonParse(imp.timeline_notes, []),
      recommendedApproach:
        (meta.recommended_engagement_approach as string) ?? "",
    };
  });

  // Build heatmap roles from role metadata
  const heatmapRoles: HeatmapRole[] = (roles ?? [])
    .filter((r) => {
      const m = (r.metadata ?? {}) as Record<string, unknown>;
      return m.impact_level;
    })
    .map((r) => {
      const m = (r.metadata ?? {}) as Record<string, unknown>;
      return {
        id: r.id,
        title: r.title,
        department: r.department,
        headcount: r.headcount,
        impact_level: (m.impact_level as ImpactLevel) ?? "low",
        resistance_likelihood:
          (m.resistance_likelihood as ResistanceLikelihood) ?? "low",
        impact_reasoning: (m.impact_reasoning as string) ?? "",
        resistance_reasoning: (m.resistance_reasoning as string) ?? "",
      };
    });

  const viewProps: ImpactsViewProps = {
    projectId: id,
    cards,
    heatmapRoles,
    totalPeople,
  };

  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight text-bone-50">
        Persona Impact Assessments
      </h1>
      {impactList.length === 0 ? (
        <div className="rounded border border-navy-700 bg-navy-800 px-6 py-12 text-center">
          <p className="text-sm text-bone-200">
            No impact assessments generated yet. Run the analysis from the
            project overview page.
          </p>
        </div>
      ) : (
        <ImpactsView {...viewProps} />
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function safeJsonParse<T>(value: unknown, fallback: T): T {
  if (typeof value !== "string") return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function extractSummary(whatChanges: unknown): string {
  const parsed = safeJsonParse<{ item: string; description: string }[]>(
    whatChanges,
    []
  );
  if (parsed.length === 0) return "";
  // Build a brief summary from the first few change items
  return parsed
    .slice(0, 3)
    .map((c) => c.item)
    .join(", ");
}

function extractKeyMessage(timelineNotes: unknown): string {
  const parsed = safeJsonParse<{ phase: string; what_happens: string }[]>(
    timelineNotes,
    []
  );
  if (parsed.length === 0) return "";
  return parsed[0]?.what_happens ?? "";
}
