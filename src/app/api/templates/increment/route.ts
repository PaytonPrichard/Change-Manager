import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Missing id" }, { status: 400 });
    }

    const supabase = await createClient();

    // Fetch current count then increment
    const { data: tpl } = await supabase
      .from("project_templates")
      .select("use_count")
      .eq("id", id)
      .single();

    if (tpl) {
      await supabase
        .from("project_templates")
        .update({ use_count: (tpl.use_count ?? 0) + 1 })
        .eq("id", id);
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
