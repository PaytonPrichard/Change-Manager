import { createClient } from "@/lib/supabase/server";
import {
  getMostEditedFields,
  getRegenerationReasons,
} from "@/lib/analytics/edit-patterns";
import { PortfolioAnalytics } from "./portfolio-analytics";

export default async function AnalyticsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return <p className="text-sm text-bone-200">Sign in to view analytics.</p>;
  }

  // Fetch all user's projects with basic info
  const { data: projects } = await supabase
    .from("projects")
    .select("id, name, change_type, status")
    .order("created_at", { ascending: false });

  // Fetch all roles across projects (for resistance/impact patterns)
  const projectIds = (projects ?? []).map((p) => p.id);

  const { data: allRoles } = projectIds.length > 0
    ? await supabase
        .from("org_roles")
        .select("id, department, level, headcount, metadata, project_id")
        .in("project_id", projectIds)
    : { data: [] };

  // Fetch all impacts
  const { data: allImpacts } = projectIds.length > 0
    ? await supabase
        .from("persona_impacts")
        .select("impact_level, resistance_likelihood, project_id")
        .in("project_id", projectIds)
    : { data: [] };

  // Fetch comms count per project
  const { data: allComms } = projectIds.length > 0
    ? await supabase
        .from("communications")
        .select("id, project_id")
        .in("project_id", projectIds)
    : { data: [] };

  // Fetch templates
  const { data: templates } = await supabase
    .from("project_templates")
    .select("id, name, use_count")
    .eq("user_id", user.id)
    .order("use_count", { ascending: false });

  // Edit patterns and regen reasons
  const [editedFields, regenReasons] = await Promise.all([
    getMostEditedFields(user.id),
    getRegenerationReasons(user.id),
  ]);

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-semibold tracking-tight text-bone-50">
        Analytics
      </h1>

      <PortfolioAnalytics
        projects={(projects ?? []) as ProjectRow[]}
        roles={(allRoles ?? []) as RoleRow[]}
        impacts={(allImpacts ?? []) as ImpactRow[]}
        comms={(allComms ?? []) as { id: string; project_id: string }[]}
        templates={(templates ?? []) as TemplateRow[]}
        editedFields={editedFields}
        regenReasons={regenReasons}
      />

      {/* Data & Privacy */}
      <div className="rounded border border-navy-700 bg-navy-800 p-5">
        <h2 className="text-sm font-medium text-bone-50">Data &amp; Privacy</h2>
        <p className="mt-2 text-sm leading-relaxed text-bone-200">
          Shift tracks which sections you edit most frequently to improve AI
          output quality. We never store or read the content of your edits.
          Your project data is yours. We don&apos;t use it to train models or
          improve outputs for other users.
        </p>
      </div>
    </div>
  );
}

// Types for the server → client boundary
interface ProjectRow {
  id: string;
  name: string;
  change_type: string;
  status: string;
}
interface RoleRow {
  id: string;
  department: string;
  level: string;
  headcount: number;
  metadata: Record<string, unknown> | null;
  project_id: string;
}
interface ImpactRow {
  impact_level: string;
  resistance_likelihood: string;
  project_id: string;
}
interface TemplateRow {
  id: string;
  name: string;
  use_count: number;
}
export type { ProjectRow, RoleRow, ImpactRow, TemplateRow };
