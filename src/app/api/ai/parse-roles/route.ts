import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { callClaude } from "@/lib/ai/client";

const inputSchema = z.object({
  description: z.string().min(1),
  projectContext: z.string().optional(),
  mode: z.enum(["parse", "distribute"]).default("parse"),
  totalHeadcount: z.number().int().positive().optional(),
  roleTitles: z.array(z.string()).optional(),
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

    const { description, projectContext, mode, totalHeadcount, roleTitles } = parsed.data;

    if (mode === "distribute" && totalHeadcount && roleTitles) {
      return handleDistribute(totalHeadcount, roleTitles);
    }

    const system = `You parse natural language descriptions of organizational roles into structured data for a change management tool. Return valid JSON only, no markdown fences, no preamble.`;

    const userPrompt = `The user is describing who is affected by an organizational change.
${projectContext ? `\nProject context: "${projectContext}"\n` : ""}
Their description:
"${description}"

Parse this into structured roles. For each role, determine:
- title: standard HR job title
- department: the department or function
- level: one of "executive", "senior", "middle", or "frontline"
- headcount: number of people (estimate if not specified)
- estimated: true if headcount was estimated, false if explicitly stated

Return a JSON object: { "roles": [{ "title": "...", "department": "...", "level": "...", "headcount": N, "estimated": true/false }] }

Be thorough. If the description implies multiple distinct roles, create separate entries for each. Use realistic organizational titles.`;

    const res = await callClaude(system, userPrompt, { maxTokens: 1000 });

    // Parse the response
    let roles: unknown[];
    try {
      const parsed = JSON.parse(res.content.trim());
      roles = parsed.roles ?? parsed;
    } catch {
      // Try extracting JSON from markdown fences
      const match = res.content.match(/```(?:json)?\s*\n?([\s\S]*?)\n?\s*```/);
      if (match) {
        const parsed = JSON.parse(match[1].trim());
        roles = parsed.roles ?? parsed;
      } else {
        return NextResponse.json({ error: "Failed to parse AI response" }, { status: 500 });
      }
    }

    return NextResponse.json({ roles });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

async function handleDistribute(totalHeadcount: number, roleTitles: string[]) {
  const system = `You distribute headcount across organizational roles based on typical corporate ratios. Return valid JSON only.`;

  const userPrompt = `Distribute ${totalHeadcount} total people across these roles: ${roleTitles.join(", ")}.

Use typical organizational ratios:
- Executive roles: 1-3% of total
- Senior management: 5-10%
- Middle management: 15-25%
- Frontline/individual contributors: 60-80%

Return a JSON object: { "distribution": [{ "title": "...", "headcount": N }] }

Ensure the headcounts sum to exactly ${totalHeadcount}.`;

  const res = await callClaude(system, userPrompt, { maxTokens: 500 });

  try {
    const parsed = JSON.parse(res.content.trim());
    return NextResponse.json({ distribution: parsed.distribution ?? parsed });
  } catch {
    return NextResponse.json({ error: "Failed to parse distribution" }, { status: 500 });
  }
}
