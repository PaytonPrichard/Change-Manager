import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const inputSchema = z.object({
  projectId: z.string().uuid(),
  sourceType: z.enum(["persona_impact", "communication", "change_analysis"]),
  sourceId: z.string().uuid(),
  fieldName: z.string().min(1),
  editType: z.enum(["rewrite", "addition", "deletion", "tone_adjustment"]),
  editMagnitude: z.number(),
  timeToEditSeconds: z.number().int().min(0),
  contentActions: z.object({
    sentences_added: z.number().int(),
    sentences_removed: z.number().int(),
    sentences_modified: z.number().int(),
    section_length_before: z.number().int(),
    section_length_after: z.number().int(),
  }),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = inputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const d = parsed.data;
    const { error } = await supabase.from("ai_output_edits").insert({
      project_id: d.projectId,
      user_id: user.id,
      source_type: d.sourceType,
      source_id: d.sourceId,
      field_name: d.fieldName,
      edit_type: d.editType,
      edit_magnitude: d.editMagnitude,
      time_to_edit_seconds: d.timeToEditSeconds,
      content_actions: d.contentActions,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
