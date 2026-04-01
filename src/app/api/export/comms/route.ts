import React from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { CommsPdfDocument } from "@/lib/export/comms-pdf";
import type { Communication, Project } from "@/types";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const communicationId = searchParams.get("communicationId");

    if (!communicationId) {
      return NextResponse.json({ error: "Missing communicationId" }, { status: 400 });
    }

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Fetch communication with project join for auth
    const { data: comm, error: commErr } = await supabase
      .from("communications")
      .select("*, projects!inner(id, name, user_id, timeline_start, timeline_end, description, change_type, strategic_rationale, status, created_at, updated_at)")
      .eq("id", communicationId)
      .single();

    if (commErr || !comm) {
      return NextResponse.json({ error: "Communication not found" }, { status: 404 });
    }

    const project = comm.projects as unknown as Project;
    const communication = {
      id: comm.id,
      project_id: comm.project_id,
      comm_type: comm.comm_type,
      target_audience: comm.target_audience,
      tone: comm.tone,
      subject: comm.subject,
      body: comm.body,
      ai_generated: comm.ai_generated,
      created_at: comm.created_at,
    } as Communication;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const element = React.createElement(CommsPdfDocument, {
      communication,
      project,
    }) as any;
    const buffer = await renderToBuffer(element);

    const safeName = (comm.subject || "communication")
      .replace(/[^a-zA-Z0-9-_ ]/g, "")
      .replace(/\s+/g, "-")
      .slice(0, 50);

    return new Response(new Uint8Array(buffer), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeName}.pdf"`,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Export failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
