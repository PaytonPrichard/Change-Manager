import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { EditWizardLoader } from "./edit-wizard-loader";
import type { ChangeType, OrgLevel, DimensionType } from "@/types";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function EditProjectPage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();

  // Fetch project
  const { data: project, error: projectErr } = await supabase
    .from("projects")
    .select("id, name, description, change_type, strategic_rationale, timeline_start, timeline_end, status")
    .eq("id", id)
    .single();

  if (projectErr || !project) {
    notFound();
  }

  // Fetch roles
  const { data: roles } = await supabase
    .from("org_roles")
    .select("title, department, level, headcount, current_tools, current_processes, metadata")
    .eq("project_id", id)
    .order("title");

  // Fetch dimensions
  const { data: dimensions } = await supabase
    .from("change_dimensions")
    .select("dimension_type, current_state, future_state")
    .eq("project_id", id);

  // Check if analysis exists
  const { count: impactCount } = await supabase
    .from("persona_impacts")
    .select("id", { count: "exact", head: true })
    .eq("project_id", id);

  return (
    <EditWizardLoader
      projectId={id}
      projectData={{
        name: project.name,
        changeType: project.change_type as ChangeType,
        description: project.description ?? "",
        strategicRationale: project.strategic_rationale ?? "",
        timelineStart: project.timeline_start ?? "",
        timelineEnd: project.timeline_end ?? "",
      }}
      roles={(roles ?? []).map((r) => ({
        title: r.title,
        department: r.department,
        level: r.level as OrgLevel,
        headcount: r.headcount,
        current_tools: r.current_tools ?? [],
        current_processes: r.current_processes ?? "",
        metadata: (r.metadata ?? {}) as Record<string, unknown>,
      }))}
      dimensions={(dimensions ?? []).map((d) => ({
        dimension_type: d.dimension_type as DimensionType,
        current_state: d.current_state ?? "",
        future_state: d.future_state ?? "",
      }))}
      hasExistingAnalysis={(impactCount ?? 0) > 0}
    />
  );
}
