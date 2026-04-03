import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

    const { data: projects } = await supabase
      .from("projects")
      .select("*")
      .order("created_at", { ascending: false });

    const projectIds = (projects ?? []).map((p) => p.id);

    let roles: unknown[] = [];
    let dimensions: unknown[] = [];
    let impacts: unknown[] = [];
    let comms: unknown[] = [];

    if (projectIds.length > 0) {
      const { data: r } = await supabase.from("org_roles").select("*").in("project_id", projectIds);
      roles = r ?? [];
      const { data: d } = await supabase.from("change_dimensions").select("*").in("project_id", projectIds);
      dimensions = d ?? [];
      const { data: i } = await supabase.from("persona_impacts").select("*").in("project_id", projectIds);
      impacts = i ?? [];
      const { data: c } = await supabase.from("communications").select("*").in("project_id", projectIds);
      comms = c ?? [];
    }

    const exportData = {
      exported_at: new Date().toISOString(),
      user_id: user.id,
      email: user.email,
      projects: projects ?? [],
      org_roles: roles,
      change_dimensions: dimensions,
      persona_impacts: impacts,
      communications: comms,
    };

    const json = JSON.stringify(exportData, null, 2);

    return new Response(json, {
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="shift-data-export-${new Date().toISOString().slice(0, 10)}.json"`,
      },
    });
  } catch {
    return NextResponse.json({ error: "Export failed" }, { status: 500 });
  }
}
