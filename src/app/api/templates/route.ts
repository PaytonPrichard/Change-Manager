import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const CATEGORIES = [
  "erp_implementation",
  "restructuring",
  "m_and_a_integration",
  "operating_model",
  "technology_rollout",
  "workplace_transformation",
  "custom",
] as const;

const createSchema = z.object({
  name: z.string().min(1),
  description: z.string().default(""),
  category: z.enum(CATEGORIES),
  isPublic: z.boolean().default(false),
  templateData: z.object({
    change_type: z.string(),
    description_template: z.string(),
    rationale_template: z.string(),
    suggested_roles: z.array(
      z.object({ title: z.string(), department: z.string(), level: z.string() })
    ),
    change_dimensions: z.array(
      z.object({
        dimensionType: z.string(),
        currentState_template: z.string(),
        futureState_template: z.string(),
      })
    ),
    prompt_overrides: z
      .object({
        additional_system_context: z.string().optional(),
        industry_context: z.string().optional(),
        methodology_preferences: z.string().optional(),
      })
      .default({}),
  }),
});

export async function GET() {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // RLS handles filtering: public + own
    const { data, error } = await supabase
      .from("project_templates")
      .select("*")
      .order("use_count", { ascending: false });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = createSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid input", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const d = parsed.data;
    const { data: template, error } = await supabase
      .from("project_templates")
      .insert({
        user_id: user.id,
        name: d.name,
        description: d.description,
        category: d.category,
        is_public: d.isPublic,
        template_data: d.templateData,
      })
      .select("id")
      .single();

    if (error || !template) {
      return NextResponse.json({ error: error?.message ?? "Failed" }, { status: 500 });
    }

    return NextResponse.json(template, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing id" }, { status: 400 });
    }

    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { error } = await supabase
      .from("project_templates")
      .delete()
      .eq("id", id)
      .eq("user_id", user.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
