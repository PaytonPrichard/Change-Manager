import { createClient } from "@/lib/supabase/server";

export interface ProjectAnalyticsData {
  total_roles: number;
  total_headcount: number;
  high_impact_percentage: number;
  high_resistance_percentage: number;
  most_common_resistance_type: string;
  avg_impact_per_department: Record<string, number>;
  comms_generated: number;
  edits_made: number;
  most_edited_fields: string[];
  regeneration_count: number;
}

/**
 * Compute analytics for a single project and upsert into project_analytics.
 */
export async function computeAndStoreProjectAnalytics(
  projectId: string
): Promise<ProjectAnalyticsData> {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error("Not authenticated");

  // Fetch roles
  const { data: roles } = await supabase
    .from("org_roles")
    .select("id, headcount, department, metadata")
    .eq("project_id", projectId);

  const allRoles = roles ?? [];
  const totalRoles = allRoles.length;
  const totalHeadcount = allRoles.reduce(
    (s, r: { headcount: number }) => s + r.headcount,
    0
  );

  // Fetch impacts
  const { data: impacts } = await supabase
    .from("persona_impacts")
    .select("impact_level, resistance_likelihood")
    .eq("project_id", projectId);

  const allImpacts = impacts ?? [];
  const highImpact = allImpacts.filter(
    (i: { impact_level: string }) => i.impact_level === "high"
  ).length;
  const highResistance = allImpacts.filter(
    (i: { resistance_likelihood: string }) => i.resistance_likelihood === "high"
  ).length;

  const highImpactPct =
    allImpacts.length > 0
      ? Math.round((highImpact / allImpacts.length) * 100)
      : 0;
  const highResistancePct =
    allImpacts.length > 0
      ? Math.round((highResistance / allImpacts.length) * 100)
      : 0;

  // Resistance types from role metadata
  const resistanceTypes: Record<string, number> = {};
  for (const role of allRoles) {
    const meta = (role.metadata ?? {}) as Record<string, unknown>;
    const rt = meta.resistance_type as string;
    if (rt) resistanceTypes[rt] = (resistanceTypes[rt] ?? 0) + 1;
  }
  const mostCommonResistance =
    Object.entries(resistanceTypes).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "none";

  // Impact per department
  const deptImpact: Record<string, { total: number; count: number }> = {};
  for (const role of allRoles) {
    const meta = (role.metadata ?? {}) as Record<string, unknown>;
    const level = meta.impact_level as string;
    const score = level === "high" ? 3 : level === "medium" ? 2 : 1;
    const dept = (role as { department: string }).department;
    if (!deptImpact[dept]) deptImpact[dept] = { total: 0, count: 0 };
    deptImpact[dept].total += score;
    deptImpact[dept].count += 1;
  }
  const avgImpactPerDept: Record<string, number> = {};
  for (const [dept, { total, count }] of Object.entries(deptImpact)) {
    avgImpactPerDept[dept] = Math.round((total / count) * 100) / 100;
  }

  // Comms count
  const { count: commsCount } = await supabase
    .from("communications")
    .select("id", { count: "exact", head: true })
    .eq("project_id", projectId);

  // Edits count
  const { count: editsCount } = await supabase
    .from("ai_output_edits")
    .select("id", { count: "exact", head: true })
    .eq("project_id", projectId);

  // Most edited fields
  const { data: edits } = await supabase
    .from("ai_output_edits")
    .select("field_name")
    .eq("project_id", projectId);

  const fieldCounts: Record<string, number> = {};
  for (const e of edits ?? []) {
    fieldCounts[e.field_name] = (fieldCounts[e.field_name] ?? 0) + 1;
  }
  const mostEditedFields = Object.entries(fieldCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([f]) => f);

  // Regen count
  const { count: regenCount } = await supabase
    .from("ai_regenerations")
    .select("id", { count: "exact", head: true })
    .eq("project_id", projectId);

  const analyticsData: ProjectAnalyticsData = {
    total_roles: totalRoles,
    total_headcount: totalHeadcount,
    high_impact_percentage: highImpactPct,
    high_resistance_percentage: highResistancePct,
    most_common_resistance_type: mostCommonResistance,
    avg_impact_per_department: avgImpactPerDept,
    comms_generated: commsCount ?? 0,
    edits_made: editsCount ?? 0,
    most_edited_fields: mostEditedFields,
    regeneration_count: regenCount ?? 0,
  };

  // Upsert
  await supabase.from("project_analytics").upsert(
    {
      project_id: projectId,
      user_id: user.id,
      analytics_data: analyticsData as unknown as Record<string, unknown>,
      computed_at: new Date().toISOString(),
    },
    { onConflict: "project_id" }
  );

  return analyticsData;
}
