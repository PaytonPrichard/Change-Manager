import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import {
  ProjectOverview,
  type ProjectOverviewData,
} from "@/components/project/project-overview";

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

  // Fetch persona impacts
  const { data: impacts } = await supabase
    .from("persona_impacts")
    .select("id, role_id, impact_level, resistance_likelihood")
    .eq("project_id", id);

  // Count communications
  const { count: commsCount } = await supabase
    .from("communications")
    .select("id", { count: "exact", head: true })
    .eq("project_id", id);

  const data: ProjectOverviewData = {
    project: project as ProjectOverviewData["project"],
    roles: (roles ?? []) as ProjectOverviewData["roles"],
    dimensions: (dimensions ?? []) as ProjectOverviewData["dimensions"],
    impacts: (impacts ?? []) as ProjectOverviewData["impacts"],
    commsCount: commsCount ?? 0,
  };

  return <ProjectOverview data={data} />;
}
