import React from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { ImpactPdfDocument } from "@/lib/export/impact-pdf";
import { generateImpactDocx } from "@/lib/export/impact-docx";
import type { Project, OrgRole, PersonaImpact } from "@/types";
import type { ChangeAnalysisResponse } from "@/types/ai";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const projectId = searchParams.get("projectId");
    const format = searchParams.get("format") ?? "pdf";

    if (!projectId) {
      return NextResponse.json({ error: "Missing projectId" }, { status: 400 });
    }
    if (format !== "pdf" && format !== "docx") {
      return NextResponse.json({ error: "Format must be pdf or docx" }, { status: 400 });
    }

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Fetch project (RLS enforces ownership)
    const { data: project, error: projectErr } = await supabase
      .from("projects")
      .select("*")
      .eq("id", projectId)
      .single();
    if (projectErr || !project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    // Fetch roles
    const { data: roles } = await supabase
      .from("org_roles")
      .select("*")
      .eq("project_id", projectId)
      .order("title");

    // Fetch impacts
    const { data: impacts } = await supabase
      .from("persona_impacts")
      .select("*")
      .eq("project_id", projectId);

    if (!impacts || impacts.length === 0) {
      return NextResponse.json(
        { error: "No impacts found. Run analysis first." },
        { status: 400 }
      );
    }

    const typedProject = project as Project;
    const typedRoles = (roles ?? []) as OrgRole[];
    const typedImpacts = impacts as PersonaImpact[];

    // Fetch stored change analysis, fall back to empty if not available
    const storedAnalysis = project.change_analysis_data as ChangeAnalysisResponse | null;
    if (!storedAnalysis) {
      return NextResponse.json(
        { error: "Analysis must be completed before exporting." },
        { status: 400 }
      );
    }
    const changeAnalysis: ChangeAnalysisResponse = storedAnalysis;

    const safeName = typedProject.name.replace(/[^a-zA-Z0-9-_ ]/g, "").replace(/\s+/g, "-");

    if (format === "pdf") {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const element = React.createElement(ImpactPdfDocument, {
        project: typedProject,
        impacts: typedImpacts,
        roles: typedRoles,
        changeAnalysis,
      }) as any;
      const buffer = await renderToBuffer(element);

      return new Response(new Uint8Array(buffer), {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="${safeName}-impact-report.pdf"`,
        },
      });
    }

    // DOCX
    const blob = await generateImpactDocx(
      typedProject,
      typedImpacts,
      typedRoles,
      changeAnalysis
    );
    const arrayBuffer = await blob.arrayBuffer();

    return new Response(arrayBuffer, {
      headers: {
        "Content-Type":
          "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "Content-Disposition": `attachment; filename="${safeName}-impact-report.docx"`,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Export failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
