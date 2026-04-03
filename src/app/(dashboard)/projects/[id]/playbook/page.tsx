import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { PlaybookView } from "@/components/project/playbook-view";
import type { PlaybookPhase, PlaybookAction } from "@/types";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function PlaybookPage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();

  // Verify project exists
  const { data: project, error: projectErr } = await supabase
    .from("projects")
    .select("id, name, timeline_start, timeline_end")
    .eq("id", id)
    .single();

  if (projectErr || !project) {
    notFound();
  }

  // Check if analysis has been run (persona impacts exist)
  const { count: impactCount } = await supabase
    .from("persona_impacts")
    .select("id", { count: "exact", head: true })
    .eq("project_id", id);

  const analysisComplete = (impactCount ?? 0) > 0;

  // Fetch playbook phases
  const { data: phases } = await supabase
    .from("playbook_phases")
    .select("*")
    .eq("project_id", id)
    .order("sort_order");

  // Fetch playbook actions
  const { data: actions } = await supabase
    .from("playbook_actions")
    .select("*")
    .eq("project_id", id)
    .order("due_date");

  // Fetch role titles for audience dropdown
  const { data: roles } = await supabase
    .from("org_roles")
    .select("id, title")
    .eq("project_id", id)
    .order("title");

  const roleTitles = (roles ?? []).map((r) => r.title);

  return (
    <PlaybookView
      projectId={id}
      analysisComplete={analysisComplete}
      phases={(phases ?? []) as PlaybookPhase[]}
      actions={(actions ?? []) as PlaybookAction[]}
      roleTitles={roleTitles}
    />
  );
}
