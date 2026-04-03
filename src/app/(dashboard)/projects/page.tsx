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

  // Fetch projects with description and rationale for completeness checks
  const { data: projects } = await supabase
    .from("projects")
    .select(
      "id, name, description, strategic_rationale, change_type, status, timeline_start, timeline_end, updated_at"
    )
    .order("updated_at", { ascending: false });

  const projectIds = (projects ?? []).map((p) => p.id);

  // Batch-fetch role counts, dimension counts, impact counts, and latest analysis time
  let roleCounts: Record<string, { count: number; headcount: number }> = {};
  let dimensionCounts: Record<string, number> = {};
  let impactData: Record<string, { count: number; latestAt: string | null }> = {};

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

    const { data: dims } = await supabase
      .from("change_dimensions")
      .select("project_id, current_state, future_state")
      .in("project_id", projectIds);

    for (const dim of dims ?? []) {
      const pid = dim.project_id as string;
      // Only count dimensions that have both current and future state
      if ((dim.current_state ?? "").trim() && (dim.future_state ?? "").trim()) {
        dimensionCounts[pid] = (dimensionCounts[pid] ?? 0) + 1;
      }
    }

    const { data: impacts } = await supabase
      .from("persona_impacts")
      .select("project_id, created_at")
      .in("project_id", projectIds)
      .order("created_at", { ascending: false });

    for (const imp of impacts ?? []) {
      const pid = imp.project_id as string;
      if (!impactData[pid]) {
        impactData[pid] = { count: 0, latestAt: imp.created_at };
      }
      impactData[pid].count++;
    }
  }

  // Assemble list items
  const items: ProjectListItem[] = (projects ?? []).map((p) => {
    const rc = roleCounts[p.id];
    const dimCount = dimensionCounts[p.id] ?? 0;
    const impact = impactData[p.id];
    const hasName = !!(p.name ?? "").trim();
    const hasDescription = !!(p.description ?? "").trim();
    const hasRationale = !!(p.strategic_rationale ?? "").trim();
    const hasStartDate = !!p.timeline_start;
    const hasEndDate = !!p.timeline_end;
    const hasRoles = (rc?.count ?? 0) > 0;
    const hasDimensions = dimCount > 0;

    const step1Complete = hasName && hasDescription;
    const step2Complete = hasRationale && hasStartDate && hasEndDate;
    const step3Complete = hasRoles;
    const step4Complete = hasDimensions;
    const stepsComplete = [step1Complete, step2Complete, step3Complete, step4Complete].filter(Boolean).length;
    const analysisReady = step3Complete && step4Complete;

    // Determine analysis freshness
    let analysisStatus: "none" | "current" | "outdated" = "none";
    if (impact && impact.count > 0) {
      if (impact.latestAt && p.updated_at && p.updated_at > impact.latestAt) {
        analysisStatus = "outdated";
      } else {
        analysisStatus = "current";
      }
    }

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
      impactCount: impact?.count ?? 0,
      stepsComplete,
      analysisReady,
      analysisStatus,
    };
  });

  return (
    <div>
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
