import type {
  Project,
  ChangeDimension,
  OrgRole,
  PersonaImpact,
  Communication,
  CommType,
  Tone,
} from "@/types";
import type {
  ChangeAnalysisResponse,
  RoleMappingEntry,
  ImpactGenerationResponse,
} from "@/types/ai";

export interface PromptPair {
  system: string;
  user: string;
}

export interface PromptOverrides {
  additional_system_context?: string;
  industry_context?: string;
  methodology_preferences?: string;
}

// TODO: Inject user AI preferences (tone, detail_level, methodology)
// from profiles.ai_preferences into prompt builders. Each builder
// should accept an optional userPreferences param and adjust:
// - tone → append tone instruction to system prompt
// - detail_level → adjust output length guidance in instructions
// - methodology → inject methodology framing into <methodology> XML section
// Fetch preferences via: supabase.from("profiles").select("ai_preferences").eq("id", userId)

function applySystemOverride(system: string, overrides?: PromptOverrides): string {
  if (!overrides?.additional_system_context) return system;
  return `${system}\n\nAdditional context for this type of transformation: ${overrides.additional_system_context}`;
}

function buildOverrideSections(overrides?: PromptOverrides): string {
  if (!overrides) return "";
  const parts: string[] = [];
  if (overrides.industry_context) {
    parts.push(`<industry_context>\n${overrides.industry_context}\n</industry_context>`);
  }
  if (overrides.methodology_preferences) {
    parts.push(`<methodology>\n${overrides.methodology_preferences}\n</methodology>`);
  }
  return parts.length > 0 ? "\n\n" + parts.join("\n\n") : "";
}

// ---------------------------------------------------------------------------
// 1. Change Analysis
// ---------------------------------------------------------------------------

export function buildChangeAnalysisPrompt(
  project: Project,
  dimensions: ChangeDimension[],
  overrides?: PromptOverrides
): PromptPair {
  const system = applySystemOverride(`You are an expert organizational change management analyst with 20 years of experience advising Fortune 500 companies through complex transformations. You specialize in identifying cascading impacts across organizational layers and predicting adoption risks before they materialize. When analyzing structural changes, you go beyond the org chart. You identify the second-order human consequences: who loses authority, who loses proximity to their team, who gains unwanted visibility, whose informal influence networks get disrupted. You understand that every structural change has an emotional consequence, and you name it explicitly.`, overrides);

  const dimensionXml = dimensions
    .map(
      (d) => `  <dimension type="${d.dimension_type}">
    <current_state>${d.current_state}</current_state>
    <future_state>${d.future_state}</future_state>
  </dimension>`
    )
    .join("\n");

  const overrideSections = buildOverrideSections(overrides);

  const user = `<project_context>
  <name>${project.name}</name>
  <description>${project.description}</description>
  <change_type>${project.change_type}</change_type>
  <strategic_rationale>${project.strategic_rationale}</strategic_rationale>
  <timeline_start>${project.timeline_start || "Not specified"}</timeline_start>
  <timeline_end>${project.timeline_end || "Not specified"}</timeline_end>
</project_context>

<change_dimensions>
${dimensionXml}
</change_dimensions>${overrideSections}

<instructions>
Analyze this organizational change and produce a structured assessment.

Return ONLY valid JSON with no markdown fences, no preamble, no explanation outside the JSON object. The response must parse with JSON.parse().

Required JSON structure:
{
  "change_categories": [
    { "category": "string", "description": "string", "severity": "high|medium|low" }
  ],
  "process_impacts": [
    { "process_name": "string", "change_type": "eliminated|modified|new", "description": "string" }
  ],
  "technology_impacts": [
    { "system_name": "string", "change_type": "eliminated|modified|new", "description": "string" }
  ],
  "structural_impacts": [
    { "area": "string", "change_type": "eliminated|modified|new", "description": "string — do NOT simply restate the org change. Analyze the second-order human consequences: who loses authority, who loses proximity to their team, who gains visibility they didn't have before, whose informal influence networks get disrupted. Every structural change has an emotional consequence. Name it." }
  ],
  "key_risks": [
    { "risk": "string", "likelihood": "high|medium|low", "impact": "high|medium|low", "mitigation_suggestion": "string" }
  ],
  "adoption_barriers": [
    { "barrier": "string", "affected_groups": ["string"], "recommended_approach": "string" }
  ],
  "quick_wins": [
    { "action": "string", "impact": "string", "effort_level": "low", "timeline_days": 7|14|21|30 }
  ]
}

A quick win must be achievable within 30 days with no more than two approval layers. If it requires cross-functional consensus, committee formation, or multi-month coordination, it is NOT a quick win regardless of how valuable it is. effort_level must be "low" for all quick wins by definition. timeline_days should be a realistic estimate (7, 14, 21, or 30). Focus on actions that create visible momentum and build confidence in the transformation early. Examples of real quick wins: deploying a single new tool to a pilot group, establishing a communication cadence, assigning named relationship managers, creating a dashboard from existing data. Examples of things that are NOT quick wins: standardizing chart of accounts across offices, redesigning incentive structures, implementing ERP modules.

Be specific and concrete. Reference actual processes, systems, and teams from the project context. Do not use vague language like "various processes may be affected." Name the processes. Name the systems. Name the risks.

For structural_impacts specifically: do not just say "reporting lines change." Say who loses authority and why that matters to them. Say who loses daily proximity to people they relied on. Say whose informal power (the kind that doesn't show on an org chart) gets disrupted. Name the emotional consequence alongside the structural one.
</instructions>`;

  return { system, user };
}

// ---------------------------------------------------------------------------
// 2. Role Mapping
// ---------------------------------------------------------------------------

export function buildRoleMappingPrompt(
  roles: OrgRole[],
  changeAnalysis: ChangeAnalysisResponse,
  overrides?: PromptOverrides
): PromptPair {
  const system = applySystemOverride(`You are an organizational psychologist specializing in predicting how different roles and levels within an organization respond to change. You understand that resistance is rational — people resist when they perceive loss of autonomy, unclear benefit, or threat to their expertise. Your job is to predict where resistance will emerge and why, not just flag it.`, overrides);

  const rolesXml = roles
    .map(
      (r) => `  <role id="${r.id}">
    <title>${r.title}</title>
    <department>${r.department}</department>
    <level>${r.level}</level>
    <headcount>${r.headcount}</headcount>
    <current_tools>${r.current_tools.join(", ") || "Not specified"}</current_tools>
    <current_processes>${r.current_processes || "Not specified"}</current_processes>
  </role>`
    )
    .join("\n");

  const overrideSections = buildOverrideSections(overrides);

  const user = `<change_analysis>
${JSON.stringify(changeAnalysis, null, 2)}
</change_analysis>

<roles>
${rolesXml}
</roles>${overrideSections}

<instructions>
For each role, predict the impact level and resistance likelihood. Think carefully about WHY each role would resist. Resistance is not random. It comes from specific, rational fears.

Return ONLY valid JSON with no markdown fences, no preamble, no explanation outside the JSON object.

Required JSON structure:
{
  "role_mappings": [
    {
      "role_id": "string (must match a role id from the input)",
      "impact_level": "high|medium|low",
      "impact_reasoning": "2-3 sentences explaining WHY this impact level. Reference specific changes that hit this role.",
      "resistance_likelihood": "high|medium|low",
      "resistance_reasoning": "2-3 sentences explaining the specific source of resistance. What exactly is this role losing, fearing, or uncertain about?",
      "resistance_type": "autonomy_loss|skill_threat|workload_fear|identity_disruption|trust_deficit|unclear_benefit",
      "primary_change_drivers": ["which specific changes from the analysis hit this role"],
      "recommended_engagement_approach": "1-2 sentences on how to approach this group. What do they need to hear? Who should deliver the message?"
    }
  ]
}

Cover every role provided. Do not skip any. Match role_id exactly to the input.
</instructions>`;

  return { system, user };
}

// ---------------------------------------------------------------------------
// 3. Persona Impact Generation
// ---------------------------------------------------------------------------

export function buildImpactGenerationPrompt(
  project: Project,
  role: OrgRole,
  changeAnalysis: ChangeAnalysisResponse,
  roleMapping: RoleMappingEntry,
  overrides?: PromptOverrides
): PromptPair {
  const system = applySystemOverride(`You are a change management practitioner writing a persona impact assessment for a specific role in an organization going through a transformation. Write as if you are explaining the change directly to someone in this role. Be concrete and specific — never say "processes may change." Say exactly which processes change and how. The goal is to replace ambiguity with clarity, because people don't resist change, they resist not knowing what's happening to them.`, overrides);

  const overrideSections = buildOverrideSections(overrides);

  const user = `<project_context>
  <name>${project.name}</name>
  <description>${project.description}</description>
  <change_type>${project.change_type}</change_type>
  <timeline_start>${project.timeline_start || "Not specified"}</timeline_start>
  <timeline_end>${project.timeline_end || "Not specified"}</timeline_end>
</project_context>

<change_analysis>
${JSON.stringify(changeAnalysis, null, 2)}
</change_analysis>

<role_details>
  <title>${role.title}</title>
  <department>${role.department}</department>
  <level>${role.level}</level>
  <headcount>${role.headcount}</headcount>
  <current_tools>${role.current_tools.join(", ") || "Not specified"}</current_tools>
  <current_processes>${role.current_processes || "Not specified"}</current_processes>
</role_details>${overrideSections}

<role_mapping>
  <impact_level>${roleMapping.impact_level}</impact_level>
  <impact_reasoning>${roleMapping.impact_reasoning}</impact_reasoning>
  <resistance_likelihood>${roleMapping.resistance_likelihood}</resistance_likelihood>
  <resistance_reasoning>${roleMapping.resistance_reasoning}</resistance_reasoning>
  <resistance_type>${roleMapping.resistance_type}</resistance_type>
  <primary_change_drivers>${roleMapping.primary_change_drivers.join("; ")}</primary_change_drivers>
</role_mapping>

<instructions>
Generate a detailed persona impact assessment for the ${role.title} role. This will be read by someone in this role and by their manager. It must be specific enough to answer "what does this mean for me?"

Return ONLY valid JSON with no markdown fences, no preamble, no explanation outside the JSON object.

Required JSON structure:
{
  "summary": "2-3 sentence overview of impact on this role. Direct and honest.",
  "what_changes": [
    { "item": "string", "description": "what specifically changes", "timing": "when this change takes effect" }
  ],
  "what_stays_same": [
    { "item": "string", "description": "why this is not affected — this matters for anchoring and reducing anxiety" }
  ],
  "new_tools": [
    { "tool_name": "string", "purpose": "string", "learning_curve": "easy|moderate|steep" }
  ],
  "removed_processes": [
    { "process": "string", "reason_removed": "string", "replacement": "what replaces it" }
  ],
  "new_processes": [
    { "process": "string", "description": "string", "training_needed": true/false }
  ],
  "training_needs": [
    { "skill": "string", "urgency": "immediate|pre_launch|ongoing", "format_suggestion": "string" }
  ],
  "day_in_the_life_before": "A narrative paragraph (4-5 sentences) describing a typical day for a ${role.title} BEFORE the change. Be specific about tasks, tools, interactions, and workflows they currently experience.",
  "day_in_the_life_after": "A narrative paragraph (4-5 sentences) describing the same day AFTER the change. Highlight what is different, what is better, and what requires adjustment. Use the same structure as the before paragraph so the reader can compare directly.",
  "timeline_notes": [
    { "phase": "string", "date_range": "string", "what_happens": "what this role should expect during this phase" }
  ],
  "key_message": "The single most important thing this person needs to hear to feel informed and supported. 1-2 sentences. Write it as if a trusted manager is saying it directly."
}

Be concrete. Use the role's actual tools and processes. Reference the specific changes from the analysis. Do not generate generic content.
</instructions>`;

  return { system, user };
}

// ---------------------------------------------------------------------------
// 4. Communication Generation
// ---------------------------------------------------------------------------

export function buildCommsGenerationPrompt(
  project: Project,
  targetAudience: string,
  tone: Tone,
  commType: CommType,
  impacts?: ImpactGenerationResponse,
  overrides?: PromptOverrides
): PromptPair {
  const system = applySystemOverride(`You are a transformation communications specialist. You write communications that are specific, honest, and actionable. You never use corporate jargon like "synergies," "alignment," or "leveraging our capabilities." You write the way a trusted manager talks to their team: direct, clear, and respectful of people's intelligence. Every communication answers three questions: what's changing, why it matters, and what you need to do.`, overrides);

  const commTypeInstructions = getCommTypeInstructions(commType);

  const toneGuidance: Record<Tone, string> = {
    formal:
      "Write in a professional, polished tone appropriate for executive-level communications. Complete sentences, measured language, structured paragraphs.",
    conversational:
      "Write in a warm, direct tone as if a respected manager is talking to their team. Short sentences. Real language. No corporate speak.",
    urgent:
      "Write with appropriate urgency. Lead with the action required. Clear deadlines. Short paragraphs. Bold the key dates and actions if present in the body.",
  };

  let impactsSection = "";
  if (impacts) {
    impactsSection = `
<persona_impacts>
${JSON.stringify(impacts, null, 2)}
</persona_impacts>`;
  }

  const overrideSections = buildOverrideSections(overrides);

  const user = `<project_context>
  <name>${project.name}</name>
  <description>${project.description}</description>
  <strategic_rationale>${project.strategic_rationale}</strategic_rationale>
  <timeline_start>${project.timeline_start || "Not specified"}</timeline_start>
  <timeline_end>${project.timeline_end || "Not specified"}</timeline_end>
</project_context>

<audience>${targetAudience}</audience>

<tone>${tone} — ${toneGuidance[tone]}</tone>

<comm_type>${commType}</comm_type>

<type_specific_instructions>
${commTypeInstructions}
</type_specific_instructions>${overrideSections}
${impactsSection}
<instructions>
Generate a ${commType.replace(/_/g, " ")} communication for the audience described above.

Return ONLY valid JSON with no markdown fences, no preamble, no explanation outside the JSON object.

Required JSON structure:
{
  "subject": "Subject line or title for the communication",
  "body": "The full communication text. Use markdown formatting (headers, bullets, bold) where appropriate.",
  "key_points": ["The 3-5 most important takeaways a reader should remember"],
  "call_to_action": "The single thing the reader should do after reading this",
  "suggested_delivery_method": "How this communication should be delivered (email, town hall, team meeting, Slack, etc.) and why"
}
</instructions>`;

  return { system, user };
}

// ---------------------------------------------------------------------------
// Comm-type specific instruction blocks
// ---------------------------------------------------------------------------

function getCommTypeInstructions(commType: CommType): string {
  switch (commType) {
    case "leadership":
      return `This is a leadership announcement. It should:
- Open with the strategic vision and business rationale
- Acknowledge that change is difficult and that people's concerns are valid
- Be specific about what is changing and why it matters for the organization
- Include a clear timeline with specific next steps
- Close with a commitment to transparency and support
- Never minimize the impact or use phrases like "seamless transition"
- End the communication with a concrete, specific description of what daily work looks like when the transformation is complete. Do NOT end with aspirational language like "together we will build something better" or "our future is bright." Instead, paint a picture: "When this is done, a client relationship manager in any office will be able to pull a real-time P&L for any engagement in seconds. A finance analyst will spend their morning analyzing trends instead of reconciling spreadsheets. An Office MD will have a single dashboard showing every metric they need without waiting for month-end." The closing should make the future state tangible and role-specific, not abstract and motivational.`;

    case "manager_talking_points":
      return `This is a set of talking points for managers to use when cascading the message to their teams. It should:
- Be in bullet-point format, easy to scan and deliver verbally
- Include 5-8 anticipated questions with suggested answers
- Include a "Do / Don't" section for message delivery (e.g., "Do: acknowledge uncertainty. Don't: promise things you can't guarantee.")
- Be written so a manager can read it 10 minutes before a team meeting and feel prepared
- Include a "If you get a question you can't answer" section with escalation guidance`;

    case "persona_faq":
      return `This is a FAQ document for a specific role or audience. It should:
- Include 8-12 questions ordered from most likely to be asked first
- Write questions in the voice of the employee, not the company ("Will I lose my job?" not "How will headcount be affected?")
- Include at least one "What if I disagree with this change?" question
- Include at least one "Who do I talk to if I have concerns?" question
- Answers should be direct and honest. If something is uncertain, say so. Never dodge.
- Each answer should be 2-4 sentences maximum`;

    case "timeline":
      return `This is a timeline communication showing the phased rollout. It should:
- Break the change into clear phases (e.g., "Phase 1: Preparation", "Phase 2: Pilot", etc.)
- For each phase, explain: what happens, what to expect, what you need to do, who to contact
- Include specific dates or date ranges where possible
- Call out key milestones that affect daily work
- End with "what to do right now" — a single concrete action`;
  }
}

// ---------------------------------------------------------------------------
// 5. Playbook Generation
// ---------------------------------------------------------------------------

export function buildPlaybookPrompt(
  project: Project,
  roles: OrgRole[],
  impacts: PersonaImpact[],
  existingCommunications: Communication[],
  overrides?: PromptOverrides
): PromptPair {
  const system = applySystemOverride(
    `You are a senior change management practitioner building an execution playbook for a transformation. You think in concrete actions, not abstract strategies. Every item answers: who does what, by when, for whom, and what does success look like.

You structure work into three phases:
- Pre-change: building awareness, preparing leaders, identifying risks
- Transition: executing the change, training, supporting adoption
- Post go-live: reinforcing new behaviors, measuring adoption, closing gaps

You sequence actions so that leadership alignment happens before broad communication, training happens before go-live, and reinforcement continues after. High-resistance groups get more engagement actions earlier in the timeline.`,
    overrides
  );

  // Build concise role summaries from impacts + metadata
  const roleSummaries = roles.map((role) => {
    const impact = impacts.find((i) => i.role_id === role.id);
    const meta = (role.metadata ?? {}) as Record<string, unknown>;
    return {
      title: role.title,
      department: role.department,
      level: role.level,
      headcount: role.headcount,
      impact_level: impact?.impact_level ?? (meta.impact_level as string) ?? "unknown",
      resistance_likelihood: impact?.resistance_likelihood ?? (meta.resistance_likelihood as string) ?? "unknown",
      resistance_type: (meta.resistance_type as string) ?? "",
    };
  });

  const commsXml = existingCommunications.length > 0
    ? `\n<existing_communications>\n${existingCommunications
        .map((c) => `  <comm id="${c.id}" type="${c.comm_type}" audience="${c.target_audience}" tone="${c.tone}">${c.subject}</comm>`)
        .join("\n")}\n</existing_communications>`
    : "";

  const overrideSections = buildOverrideSections(overrides);

  const user = `<project_context>
  <name>${project.name}</name>
  <description>${project.description}</description>
  <change_type>${project.change_type}</change_type>
  <strategic_rationale>${project.strategic_rationale}</strategic_rationale>
  <timeline_start>${project.timeline_start || "Not specified"}</timeline_start>
  <timeline_end>${project.timeline_end || "Not specified"}</timeline_end>
</project_context>

<roles>
${roleSummaries
  .map(
    (r) => `  <role title="${r.title}" department="${r.department}" level="${r.level}" headcount="${r.headcount}" impact="${r.impact_level}" resistance="${r.resistance_likelihood}" resistance_type="${r.resistance_type}" />`
  )
  .join("\n")}
</roles>
${commsXml}${overrideSections}

<instructions>
Generate a change management playbook with three phases and concrete actions.

Return ONLY valid JSON with no markdown fences, no preamble, no explanation outside the JSON object.

Required JSON structure:
{
  "phases": [
    {
      "phase_type": "pre_change|transition|post_go_live",
      "name": "descriptive phase name",
      "description": "2-3 sentences describing this phase's objectives",
      "start_date": "YYYY-MM-DD (derive from project timeline: ~30% pre-change, ~50% transition, ~20% post go-live)",
      "end_date": "YYYY-MM-DD"
    }
  ],
  "actions": [
    {
      "phase_type": "pre_change|transition|post_go_live (links to parent phase)",
      "action_type": "communication|training|engagement|manager_action|milestone_check",
      "title": "specific action title",
      "description": "2-3 sentences: what to do, expected outcome, success criteria",
      "target_audience": "specific role title from the roles list, or 'All employees'",
      "owner": "Change Lead|HR Business Partner|Department Manager|Executive Sponsor|Training Lead",
      "due_date": "YYYY-MM-DD",
      "priority": "critical|important|nice_to_have",
      "linked_existing_comm_id": "uuid of an existing communication if one matches, or null"
    }
  ]
}

Generate 8-12 actions per phase (24-36 total). Every action must reference specific roles from the project, not generic "stakeholders." High-resistance roles should have more engagement actions earlier. Sequence: leadership alignment → manager preparation → broad communication → training → go-live support → reinforcement.
</instructions>`;

  return { system, user };
}
