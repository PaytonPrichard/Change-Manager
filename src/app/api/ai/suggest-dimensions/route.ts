import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { callClaude } from "@/lib/ai/client";

const inputSchema = z.object({
  projectDescription: z.string().min(1),
  changeType: z.string(),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = inputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid input" }, { status: 400 });
    }

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { projectDescription, changeType } = parsed.data;

    const system = "You analyze project descriptions and identify the key change dimensions. Return valid JSON only, no markdown fences.";

    const userPrompt = `A change management project (type: ${changeType}) is described as:
"${projectDescription}"

Identify 2-3 specific change dimensions (process, technology, or structure) from this description. For each, provide:
- dimensionType: "process", "technology", or "structure"
- label: a short label (e.g., "Finance operations", "ERP migration")
- currentStateHint: one sentence describing what to write about the current state
- futureStateHint: one sentence describing what to write about the future state

Return: { "suggestions": [{ "dimensionType": "...", "label": "...", "currentStateHint": "...", "futureStateHint": "..." }] }`;

    const res = await callClaude(system, userPrompt, { maxTokens: 500 });

    let suggestions: unknown[];
    try {
      const data = JSON.parse(res.content.trim());
      suggestions = data.suggestions ?? data;
    } catch {
      const match = res.content.match(/```(?:json)?\s*\n?([\s\S]*?)\n?\s*```/);
      if (match) {
        const data = JSON.parse(match[1].trim());
        suggestions = data.suggestions ?? data;
      } else {
        return NextResponse.json({ error: "Failed to parse" }, { status: 500 });
      }
    }

    return NextResponse.json({ suggestions });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
