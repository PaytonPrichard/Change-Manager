import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import {
  ProjectOverview,
  type ProjectOverviewData,
} from "@/components/project/project-overview";
import type { TimelinePhaseData } from "@/components/project/transformation-timeline";
import type { ActivityItem } from "@/components/project/recent-activity";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function ProjectPage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();

  // Fetch project
  const { data: project, error: projectErr } = await supabase
    .from("projects")
    .select(
      "id, name, status, description, change_type, strategic_rationale, timeline_start, timeline_end"
    )
    .eq("id", id)
    .single();

  if (projectErr || !project) {
    notFound();
  }

  // Fetch roles
  const { data: roles } = await supabase
    .from("org_roles")
    .select("id, title, department, level, headcount, metadata")
    .eq("project_id", id)
    .order("title");

  // Fetch change dimensions
  const { data: dimensions } = await supabase
    .from("change_dimensions")
    .select("dimension_type, current_state, future_state")
    .eq("project_id", id);

  // Fetch persona impacts (include timeline_notes + created_at for dashboard panels)
  const { data: impacts } = await supabase
    .from("persona_impacts")
    .select("id, role_id, impact_level, resistance_likelihood, timeline_notes, created_at")
    .eq("project_id", id);

  // Fetch communications: count + target audiences for coverage tracking
  const { data: comms } = await supabase
    .from("communications")
    .select("id, target_audience")
    .eq("project_id", id);

  const commsCount = comms?.length ?? 0;
  const commsAudiences = [...new Set((comms ?? []).map((c) => c.target_audience))];

  // Extract timeline phases from impacts' timeline_notes
  const timelinePhases = extractTimelinePhases(impacts ?? []);

  // Build recent activity feed
  const activities = await buildActivityFeed(supabase, id, roles ?? []);

  const data: ProjectOverviewData = {
    project: project as ProjectOverviewData["project"],
    roles: (roles ?? []) as ProjectOverviewData["roles"],
    dimensions: (dimensions ?? []) as ProjectOverviewData["dimensions"],
    impacts: (impacts ?? []).map((i) => ({
      id: i.id,
      role_id: i.role_id,
      impact_level: i.impact_level,
      resistance_likelihood: i.resistance_likelihood,
    })) as ProjectOverviewData["impacts"],
    commsCount,
    commsAudiences,
    timelinePhases,
    activities,
  };

  return <ProjectOverview data={data} />;
}

// ---------------------------------------------------------------------------
// Extract + deduplicate timeline phases
// ---------------------------------------------------------------------------

function extractTimelinePhases(
  impacts: { timeline_notes: unknown }[]
): TimelinePhaseData[] {
  const seen = new Set<string>();
  const phases: TimelinePhaseData[] = [];

  for (const impact of impacts) {
    if (typeof impact.timeline_notes !== "string") continue;
    try {
      const parsed = JSON.parse(impact.timeline_notes) as TimelinePhaseData[];
      for (const phase of parsed) {
        const key = `${phase.phase}::${phase.date_range}`;
        if (!seen.has(key)) {
          seen.add(key);
          phases.push(phase);
        }
      }
    } catch {
      // Skip malformed
    }
  }

  return phases;
}

// ---------------------------------------------------------------------------
// Build recent activity from multiple tables
// ---------------------------------------------------------------------------

async function buildActivityFeed(
  supabase: Awaited<ReturnType<typeof createClient>>,
  projectId: string,
  roles: { id: string; title: string }[]
): Promise<ActivityItem[]> {
  const roleMap = new Map(roles.map((r) => [r.id, r.title]));
  const items: ActivityItem[] = [];

  // Recent impacts
  const { data: recentImpacts } = await supabase
    .from("persona_impacts")
    .select("role_id, created_at")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(5);

  for (const imp of recentImpacts ?? []) {
    items.push({
      type: "impact",
      description: `Impact generated: ${roleMap.get(imp.role_id) ?? "Unknown role"}`,
      timestamp: imp.created_at,
      href: `/projects/${projectId}/impacts#impact-${imp.role_id}`,
    });
  }

  // Recent communications
  const { data: recentComms } = await supabase
    .from("communications")
    .select("id, subject, created_at")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(3);

  for (const comm of recentComms ?? []) {
    items.push({
      type: "communication",
      description: `Communication: ${comm.subject || "Untitled"}`,
      timestamp: comm.created_at,
      href: `/projects/${projectId}/comms`,
    });
  }

  // Recent edits
  const { data: recentEdits } = await supabase
    .from("ai_output_edits")
    .select("field_name, source_id, created_at")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(3);

  for (const edit of recentEdits ?? []) {
    const title = roleMap.get(edit.source_id) ?? "";
    items.push({
      type: "edit",
      description: `Edited: ${edit.field_name}${title ? ` on ${title}` : ""}`,
      timestamp: edit.created_at,
    });
  }

  // Recent regenerations
  const { data: recentRegens } = await supabase
    .from("ai_regenerations")
    .select("source_id, created_at")
    .eq("project_id", projectId)
    .order("created_at", { ascending: false })
    .limit(2);

  for (const regen of recentRegens ?? []) {
    items.push({
      type: "regeneration",
      description: `Impact regenerated: ${roleMap.get(regen.source_id) ?? "Unknown"}`,
      timestamp: regen.created_at,
    });
  }

  // Sort by timestamp descending, limit to 10
  return items
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 10);
}
