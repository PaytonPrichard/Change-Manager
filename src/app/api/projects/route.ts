import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { createProjectPayloadSchema } from "@/lib/validations";

export async function POST(request: Request) {
  try {
    const body = await request.json();

    // Validate the full payload
    const result = createProjectPayloadSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.flatten() },
        { status: 400 }
      );
    }

    const { project, roles, changeDimensions } = result.data;

    const supabase = await createClient();

    // Get the authenticated user
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json(
        { error: "Not authenticated" },
        { status: 401 }
      );
    }

    // 1. Insert project
    const { data: newProject, error: projectError } = await supabase
      .from("projects")
      .insert({
        user_id: user.id,
        name: project.name,
        description: project.description,
        change_type: project.change_type,
        strategic_rationale: project.strategic_rationale,
        timeline_start: project.timeline_start || null,
        timeline_end: project.timeline_end || null,
        status: project.status ?? "draft",
      })
      .select("id")
      .single();

    if (projectError || !newProject) {
      return NextResponse.json(
        { error: "Failed to create project", details: projectError?.message },
        { status: 500 }
      );
    }

    const projectId = newProject.id;

    // 2. Insert roles (skip if none — draft projects may have no roles)
    if (roles.length > 0) {
      const rolesPayload = roles.map((role) => ({
        project_id: projectId,
        title: role.title,
        department: role.department,
        level: role.level,
        headcount: role.headcount,
        current_tools: role.current_tools,
        current_processes: role.current_processes,
        metadata: role.metadata,
      }));

      const { error: rolesError } = await supabase
        .from("org_roles")
        .insert(rolesPayload);

      if (rolesError) {
        await supabase.from("projects").delete().eq("id", projectId);
        return NextResponse.json(
          { error: "Failed to create roles", details: rolesError.message },
          { status: 500 }
        );
      }
    }

    // 3. Insert change dimensions (skip if none)
    if (changeDimensions.length > 0) {
      const dimensionsPayload = changeDimensions.map((dim) => ({
        project_id: projectId,
        dimension_type: dim.dimension_type,
        current_state: dim.current_state,
        future_state: dim.future_state,
        affected_role_ids: dim.affected_role_ids,
      }));

      const { error: dimensionsError } = await supabase
        .from("change_dimensions")
        .insert(dimensionsPayload);

      if (dimensionsError) {
        await supabase.from("org_roles").delete().eq("project_id", projectId);
        await supabase.from("projects").delete().eq("id", projectId);
        return NextResponse.json(
          {
            error: "Failed to create change dimensions",
            details: dimensionsError.message,
          },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({ id: projectId }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

// ---------------------------------------------------------------------------
// PUT — Update existing project
// ---------------------------------------------------------------------------

const updateSchema = createProjectPayloadSchema.extend({
  projectId: z.string().uuid(),
});

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const result = updateSchema.safeParse(body);
    if (!result.success) {
      return NextResponse.json(
        { error: "Validation failed", details: result.error.flatten() },
        { status: 400 }
      );
    }

    const { projectId, project, roles, changeDimensions } = result.data;
    const supabase = await createClient();

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Verify project exists and user owns it (RLS)
    const { data: existing, error: fetchErr } = await supabase
      .from("projects")
      .select("id")
      .eq("id", projectId)
      .single();

    if (fetchErr || !existing) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    // 1. Update project fields
    const { error: updateErr } = await supabase
      .from("projects")
      .update({
        name: project.name,
        description: project.description,
        change_type: project.change_type,
        strategic_rationale: project.strategic_rationale,
        timeline_start: project.timeline_start || null,
        timeline_end: project.timeline_end || null,
        status: project.status ?? "draft",
      })
      .eq("id", projectId);

    if (updateErr) {
      return NextResponse.json(
        { error: "Failed to update project", details: updateErr.message },
        { status: 500 }
      );
    }

    // 2. Replace roles: delete existing, insert new
    await supabase.from("org_roles").delete().eq("project_id", projectId);

    if (roles.length > 0) {
      const rolesPayload = roles.map((role) => ({
        project_id: projectId,
        title: role.title,
        department: role.department,
        level: role.level,
        headcount: role.headcount,
        current_tools: role.current_tools,
        current_processes: role.current_processes,
        metadata: role.metadata,
      }));

      const { error: rolesErr } = await supabase
        .from("org_roles")
        .insert(rolesPayload);

      if (rolesErr) {
        return NextResponse.json(
          { error: "Failed to update roles", details: rolesErr.message },
          { status: 500 }
        );
      }
    }

    // 3. Replace dimensions: delete existing, insert new
    await supabase.from("change_dimensions").delete().eq("project_id", projectId);

    if (changeDimensions.length > 0) {
      const dimsPayload = changeDimensions.map((dim) => ({
        project_id: projectId,
        dimension_type: dim.dimension_type,
        current_state: dim.current_state,
        future_state: dim.future_state,
        affected_role_ids: dim.affected_role_ids,
      }));

      const { error: dimsErr } = await supabase
        .from("change_dimensions")
        .insert(dimsPayload);

      if (dimsErr) {
        return NextResponse.json(
          { error: "Failed to update dimensions", details: dimsErr.message },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({ id: projectId }, { status: 200 });
  } catch {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
