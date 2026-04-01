import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import {
  CommsView,
  type CommItem,
  type RoleOption,
} from "@/components/comms/comms-view";

interface Props {
  params: Promise<{ id: string }>;
}

export default async function CommsPage({ params }: Props) {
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

  // Fetch communications
  const { data: comms } = await supabase
    .from("communications")
    .select("id, comm_type, subject, body, target_audience, tone, created_at")
    .eq("project_id", id)
    .order("created_at", { ascending: false });

  // Fetch roles for the audience dropdown
  const { data: roles } = await supabase
    .from("org_roles")
    .select("id, title, department, metadata")
    .eq("project_id", id)
    .order("title");

  const roleOptions: RoleOption[] = (roles ?? []).map((r) => {
    const meta = (r.metadata ?? {}) as Record<string, unknown>;
    return {
      id: r.id,
      title: r.title,
      department: r.department,
      impact_level: (meta.impact_level as string) ?? null,
    };
  });

  return (
    <div>
      <h1 className="mb-6 text-2xl font-semibold tracking-tight text-bone-50">
        Communications
      </h1>
      <CommsView
        projectId={id}
        initialComms={(comms ?? []) as CommItem[]}
        roles={roleOptions}
      />
    </div>
  );
}
