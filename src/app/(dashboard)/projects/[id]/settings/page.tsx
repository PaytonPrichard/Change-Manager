import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { ProjectSettings } from "./project-settings";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function SettingsPage({ params }: Props) {
  const { id } = await params;
  const supabase = await createClient();

  const { data: project, error } = await supabase
    .from("projects")
    .select(
      "id, name, description, strategic_rationale, timeline_start, timeline_end, status"
    )
    .eq("id", id)
    .single();

  if (error || !project) {
    notFound();
  }

  return (
    <ProjectSettings
      project={{
        id: project.id,
        name: project.name,
        description: project.description ?? "",
        strategic_rationale: project.strategic_rationale ?? "",
        timeline_start: project.timeline_start ?? "",
        timeline_end: project.timeline_end ?? "",
        status: project.status,
      }}
    />
  );
}
