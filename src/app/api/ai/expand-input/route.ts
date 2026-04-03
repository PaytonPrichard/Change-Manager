import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { callClaude } from "@/lib/ai/client";

const inputSchema = z.object({
  field: z.enum(["description", "rationale", "current_state", "future_state"]),
  briefInput: z.string().min(1, "Input is required"),
  context: z.object({
    changeType: z.string().optional(),
    projectDescription: z.string().optional(),
    dimensionType: z.string().optional(),
  }).default({}),
});

const PROMPTS: Record<string, (brief: string, ctx: Record<string, string | undefined>) => { system: string; user: string }> = {
  description: (brief, ctx) => ({
    system: "You expand brief notes into clear, professional project descriptions for change management practitioners. Preserve the user's meaning exactly. Don't add information they didn't imply. Don't use jargon. Write 3-4 sentences covering what's changing, the scope, and the scale of impact.",
    user: `The user is setting up a change management project${ctx.changeType ? ` (${ctx.changeType} change)` : ""}.

They wrote this brief note about the project:
"${brief}"

Expand this into a clear, professional project description of 3-4 sentences. Return ONLY the expanded text, no quotes, no preamble.`,
  }),
  rationale: (brief, ctx) => ({
    system: "You expand brief notes into clear, professional strategic rationale statements for change management practitioners. Preserve the user's meaning exactly. Don't add information they didn't imply. Don't use jargon. Write 2-3 sentences covering the business case and what happens if the organization doesn't change.",
    user: `The user is setting up a change management project.
${ctx.projectDescription ? `\nProject description: "${ctx.projectDescription}"\n` : ""}
They wrote this brief note about the strategic rationale:
"${brief}"

Expand this into a clear, professional strategic rationale of 2-3 sentences. Return ONLY the expanded text, no quotes, no preamble.`,
  }),
  current_state: (brief, ctx) => ({
    system: "You write clear, specific descriptions of current organizational states for change management. Combine the user's brief answers into a cohesive 2-3 sentence paragraph. Be concrete about systems, processes, and how work gets done today.",
    user: `The user is describing the current state of a ${ctx.dimensionType ?? "organizational"} dimension.

Their notes: "${brief}"

Write a 2-3 sentence paragraph describing this current state clearly and specifically. Return ONLY the paragraph, no quotes, no preamble.`,
  }),
  future_state: (brief, ctx) => ({
    system: "You write clear, specific descriptions of future organizational states for change management. Combine the user's brief answers into a cohesive 2-3 sentence paragraph. Be concrete about target systems, improvements, and timeline.",
    user: `The user is describing the future state of a ${ctx.dimensionType ?? "organizational"} dimension.

Their notes: "${brief}"

Write a 2-3 sentence paragraph describing this future state clearly and specifically. Return ONLY the paragraph, no quotes, no preamble.`,
  }),
};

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

    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    const { field, briefInput, context } = parsed.data;
    const promptBuilder = PROMPTS[field];
    const { system, user: userPrompt } = promptBuilder(briefInput, context);

    const res = await callClaude(system, userPrompt, { maxTokens: 500 });

    return NextResponse.json({ expandedText: res.content.trim() });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Expansion failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
