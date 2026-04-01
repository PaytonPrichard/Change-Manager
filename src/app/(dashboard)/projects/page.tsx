import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { Button } from "@/components/ui/button";
import { ProjectList, type ProjectListItem } from "@/components/project/project-list";

export default async function DashboardPage() {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return <p className="text-sm text-bone-200">Sign in to view projects.</p>;
  }

  // Fetch projects
  const { data: projects } = await supabase
    .from("projects")
    .select("id, name, change_type, status, timeline_start, timeline_end, updated_at")
    .order("updated_at", { ascending: false });

  const projectIds = (projects ?? []).map((p) => p.id);

  // Batch-fetch role and impact counts
  let roleCounts: Record<string, { count: number; headcount: number }> = {};
  let impactCounts: Record<string, number> = {};

  if (projectIds.length > 0) {
    const { data: roles } = await supabase
      .from("org_roles")
      .select("project_id, headcount")
      .in("project_id", projectIds);

    for (const role of roles ?? []) {
      const pid = role.project_id as string;
      if (!roleCounts[pid]) roleCounts[pid] = { count: 0, headcount: 0 };
      roleCounts[pid].count++;
      roleCounts[pid].headcount += role.headcount ?? 0;
    }

    const { data: impacts } = await supabase
      .from("persona_impacts")
      .select("project_id")
      .in("project_id", projectIds);

    for (const imp of impacts ?? []) {
      const pid = imp.project_id as string;
      impactCounts[pid] = (impactCounts[pid] ?? 0) + 1;
    }
  }

  // Assemble list items for the client component
  const items: ProjectListItem[] = (projects ?? []).map((p) => {
    const rc = roleCounts[p.id];
    return {
      id: p.id,
      name: p.name,
      change_type: p.change_type,
      status: p.status,
      timeline_start: p.timeline_start,
      timeline_end: p.timeline_end,
      updated_at: p.updated_at,
      roleCount: rc?.count ?? 0,
      headcount: rc?.headcount ?? 0,
      impactCount: impactCounts[p.id] ?? 0,
    };
  });

  return (
    <div>
      {/* Header */}
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight text-bone-50">
          Projects
        </h1>
        <Link href="/projects/new">
          <Button>New Project</Button>
        </Link>
      </div>

      <ProjectList projects={items} />
    </div>
  );
}
