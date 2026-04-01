import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { callClaude } from "@/lib/ai/client";
import { parseCommsGeneration } from "@/lib/ai/parsers";
import { getPromptVersion } from "@/lib/ai/prompt-registry";
import { toneSchema } from "@/lib/validations";

const adjustmentSchema = z.enum(["simplify", "more_specific", "change_tone"]);

const inputSchema = z.object({
  communicationId: z.string().uuid(),
  adjustment: adjustmentSchema,
  newTone: toneSchema.optional(),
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

    const { communicationId, adjustment, newTone } = parsed.data;

    if (adjustment === "change_tone" && !newTone) {
      return NextResponse.json(
        { error: "newTone is required when adjustment is change_tone" },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // Auth
    const {
      data: { user },
      error: authErr,
    } = await supabase.auth.getUser();
    if (authErr || !user) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Fetch the existing communication (RLS enforces ownership via project)
    const { data: comm, error: commErr } = await supabase
      .from("communications")
      .select("*, projects!inner(id, user_id)")
      .eq("id", communicationId)
      .single();

    if (commErr || !comm) {
      return NextResponse.json(
        { error: "Communication not found" },
        { status: 404 }
      );
    }

    // Optionally fetch persona impacts for the "more_specific" adjustment
    let impactContext = "";
    if (adjustment === "more_specific") {
      const { data: impacts } = await supabase
        .from("persona_impacts")
        .select("*")
        .eq("project_id", comm.project_id);

      if (impacts && impacts.length > 0) {
        impactContext = `\n\n<persona_impacts>\n${JSON.stringify(impacts, null, 2)}\n</persona_impacts>`;
      }
    }

    // Build the adjustment prompt
    const system =
      "You are a transformation communications specialist. You adjust existing communications while preserving their core message and intent.";

    const adjustmentInstructions = getAdjustmentInstructions(
      adjustment,
      newTone
    );

    const userPrompt = `<existing_communication>
<subject>${comm.subject}</subject>
<body>${comm.body}</body>
<comm_type>${comm.comm_type}</comm_type>
<tone>${comm.tone}</tone>
<target_audience>${comm.target_audience}</target_audience>
</existing_communication>
${impactContext}
<instructions>
${adjustmentInstructions}

Return ONLY valid JSON with no markdown fences, no preamble, no explanation outside the JSON object.

Required JSON structure:
{
  "subject": "Updated subject line",
  "body": "Updated communication body",
  "key_points": ["3-5 key takeaways"],
  "call_to_action": "What the reader should do next",
  "suggested_delivery_method": "How to deliver this communication"
}
</instructions>`;

    const claudeRes = await callClaude(system, userPrompt);
    const result = parseCommsGeneration(claudeRes.content);

    const genMeta = {
      prompt_version: getPromptVersion("comms_generation"),
      model: claudeRes.model,
      input_tokens: claudeRes.inputTokens,
      output_tokens: claudeRes.outputTokens,
      latency_ms: claudeRes.latencyMs,
      adjustment_type: adjustment,
    };

    // Update the communication row
    const { data: updated, error: updateErr } = await supabase
      .from("communications")
      .update({
        subject: result.subject,
        body: result.body,
        tone: adjustment === "change_tone" && newTone ? newTone : comm.tone,
        prompt_version: genMeta.prompt_version,
        generation_metadata: genMeta,
      })
      .eq("id", communicationId)
      .select("*")
      .single();

    if (updateErr || !updated) {
      return NextResponse.json(
        { error: "Failed to update communication", details: updateErr?.message },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { communication: updated, aiOutput: result },
      { status: 200 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Internal server error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

function getAdjustmentInstructions(
  adjustment: "simplify" | "more_specific" | "change_tone",
  newTone?: string
): string {
  switch (adjustment) {
    case "simplify":
      return `Rewrite this communication at an 8th grade reading level. Remove all jargon and technical terms. Replace complex sentences with simple, direct ones. Keep the same structure, key points, and call to action. Do not remove any important information.`;

    case "more_specific":
      return `Add more role-specific detail to this communication. Reference specific processes, tools, timeline dates, and changes from the persona impact data provided. Replace any vague statements ("things will change") with concrete specifics ("the monthly reconciliation process will move from Excel to Workday"). Keep the same overall structure and tone.`;

    case "change_tone":
      return `Rewrite this communication in a ${newTone} tone while keeping the same content, structure, and key points. Adjust word choice, sentence length, and formality level to match the new tone.`;
  }
}
