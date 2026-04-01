import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const inputSchema = z.object({
  projectId: z.string().uuid(),
  sourceType: z.enum(["persona_impact", "communication"]),
  sourceId: z.string().uuid(),
  reasonCategory: z.enum([
    "too_generic",
    "incorrect_details",
    "wrong_tone",
    "missing_information",
    "other",
  ]),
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
    const { error } = await supabase.from("ai_regenerations").insert({
      project_id: d.projectId,
      user_id: user.id,
      source_type: d.sourceType,
      source_id: d.sourceId,
      reason_category: d.reasonCategory,
    });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
