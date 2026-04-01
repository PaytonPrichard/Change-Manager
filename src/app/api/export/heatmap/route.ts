import React from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { StakeholderMapPdfDocument } from "@/lib/export/stakeholder-map-pdf";
import type { OrgRole, PersonaImpact } from "@/types";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId");

    if (!projectId) {
      return NextResponse.json({ error: "Missing projectId" }, { status: 400 });
    }

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Fetch project for name + auth (RLS)
    const { data: project, error: projectErr } = await supabase
      .from("projects")
      .select("id, name")
      .eq("id", projectId)
      .single();
    if (projectErr || !project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    // Fetch roles and impacts
    const { data: roles } = await supabase
      .from("org_roles")
      .select("*")
      .eq("project_id", projectId)
      .order("title");

    const { data: impacts } = await supabase
      .from("persona_impacts")
      .select("*")
      .eq("project_id", projectId);

    const typedRoles = (roles ?? []) as OrgRole[];
    const typedImpacts = (impacts ?? []) as PersonaImpact[];

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const element = React.createElement(StakeholderMapPdfDocument, {
      roles: typedRoles,
      impacts: typedImpacts,
      projectName: project.name,
    }) as any;
    const buffer = await renderToBuffer(element);

    const safeName = project.name
      .replace(/[^a-zA-Z0-9-_ ]/g, "")
      .replace(/\s+/g, "-");

    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeName}-stakeholder-map.pdf"`,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Export failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
