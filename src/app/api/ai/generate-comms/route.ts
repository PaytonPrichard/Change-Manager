import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { generateCommunication } from "@/lib/ai/chains";
import { commTypeSchema, toneSchema } from "@/lib/validations";

const inputSchema = z.object({
  projectId: z.string().uuid(),
  commType: commTypeSchema,
  targetAudience: z.string().min(1, "Target audience is required"),
  tone: toneSchema,
  roleId: z.string().uuid().optional(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = inputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { projectId, commType, targetAudience, tone, roleId } = parsed.data;
    const supabase = await createClient();

    // Auth
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();
    if (authErr || !user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Verify project access (RLS)
    const { data: project, error: projectErr } = await supabase
      .from("projects")
      .select("id")
      .eq("id", projectId)
      .single();
    if (projectErr || !project) {
      return NextResponse.json({ error: "Project not found" }, { status: 404 });
    }

    const result = await generateCommunication(
      projectId,
      targetAudience,
      tone,
      commType,
      roleId
    );

    return NextResponse.json(result, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
