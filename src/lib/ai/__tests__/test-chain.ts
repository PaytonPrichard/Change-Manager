/**
 * Manual integration test for the AI engine.
 *
 * Run with:
 *   npx tsx -r tsconfig-paths/register src/lib/ai/__tests__/test-chain.ts
 *
 * Requires ANTHROPIC_API_KEY in .env.local or environment.
 *
 * Outputs saved to /test-outputs/
 */

import * as fs from "fs";
import * as path from "path";
import * as dotenv from "dotenv";

// Load .env.local for the API key
dotenv.config({ path: path.resolve(process.cwd(), ".env.local") });

import { callClaude } from "@/lib/ai/client";
import {
  buildChangeAnalysisPrompt,
  buildRoleMappingPrompt,
  buildImpactGenerationPrompt,
  buildCommsGenerationPrompt,
} from "@/lib/ai/prompts";
import {
  parseChangeAnalysis,
  parseRoleMapping,
  parseImpactGeneration,
  parseCommsGeneration,
  ParseError,
} from "@/lib/ai/parsers";
import type { Project, OrgRole, ChangeDimension } from "@/types";
import type {
  ChangeAnalysisResponse,
  RoleMappingEntry,
  ImpactGenerationResponse,
} from "@/types/ai";

// ---------------------------------------------------------------------------
// Test data
// ---------------------------------------------------------------------------

const TEST_PROJECT: Project = {
  id: "00000000-0000-0000-0000-000000000001",
  user_id: "00000000-0000-0000-0000-000000000099",
  name: "Operating Model Transformation",
  description:
    "A global professional services firm with 5,000 employees across 12 offices is shifting from a decentralized holding company model to a centralized operating model. Each office currently runs its own finance, HR, and IT functions independently. The firm is consolidating into three shared services centers, implementing a single ERP (SAP S/4HANA), and standardizing all core processes.",
  change_type: "mixed",
  strategic_rationale:
    "Rising costs from duplicate functions across offices. Inconsistent client experience. Inability to report consolidated financials in real time. Competitors have already made this shift and are operating at 15-20% lower cost basis.",
  timeline_start: "2026-04-01",
  timeline_end: "2027-06-30",
  status: "active",
  created_at: "2026-03-31T00:00:00Z",
  updated_at: "2026-03-31T00:00:00Z",
};

const TEST_ROLES: OrgRole[] = [
  {
    id: "role-001",
    project_id: TEST_PROJECT.id,
    title: "Regional Finance Director",
    department: "Finance",
    level: "senior",
    headcount: 12,
    current_tools: ["Excel", "Sage", "QuickBooks"],
    current_processes: "Manages local month-end close, approves AP/AR, produces regional P&L reports, manages team of 7-8 analysts per office.",
    metadata: {},
    created_at: "2026-03-31T00:00:00Z",
  },
  {
    id: "role-002",
    project_id: TEST_PROJECT.id,
    title: "Finance Analyst",
    department: "Finance",
    level: "frontline",
    headcount: 85,
    current_tools: ["Excel", "QuickBooks", "Access databases"],
    current_processes: "Processes invoices, runs reconciliations, prepares journal entries, produces monthly reports for regional director.",
    metadata: {},
    created_at: "2026-03-31T00:00:00Z",
  },
  {
    id: "role-003",
    project_id: TEST_PROJECT.id,
    title: "Office Managing Director",
    department: "Leadership",
    level: "executive",
    headcount: 12,
    current_tools: ["PowerPoint", "Outlook", "custom dashboards"],
    current_processes: "Oversees all office operations including finance, HR, IT. Full P&L accountability. Direct reports include all functional leads.",
    metadata: {},
    created_at: "2026-03-31T00:00:00Z",
  },
  {
    id: "role-004",
    project_id: TEST_PROJECT.id,
    title: "HR Generalist",
    department: "Human Resources",
    level: "middle",
    headcount: 24,
    current_tools: ["ADP", "Excel", "local HRIS"],
    current_processes: "Handles local recruitment, onboarding, benefits administration, employee relations, and compliance for their office.",
    metadata: {},
    created_at: "2026-03-31T00:00:00Z",
  },
  {
    id: "role-005",
    project_id: TEST_PROJECT.id,
    title: "IT Systems Administrator",
    department: "IT",
    level: "middle",
    headcount: 18,
    current_tools: ["Local servers", "Active Directory", "various vendor tools"],
    current_processes: "Maintains local IT infrastructure, supports office-specific applications, manages vendor relationships, troubleshoots hardware/software issues.",
    metadata: {},
    created_at: "2026-03-31T00:00:00Z",
  },
  {
    id: "role-006",
    project_id: TEST_PROJECT.id,
    title: "Client Relationship Manager",
    department: "Client Services",
    level: "senior",
    headcount: 45,
    current_tools: ["Salesforce", "Outlook", "PowerPoint"],
    current_processes: "Manages client accounts, coordinates cross-office engagements, relies on local finance for billing and local HR for staffing.",
    metadata: {},
    created_at: "2026-03-31T00:00:00Z",
  },
  {
    id: "role-007",
    project_id: TEST_PROJECT.id,
    title: "Executive Assistant",
    department: "Administration",
    level: "frontline",
    headcount: 30,
    current_tools: ["Outlook", "Concur", "local expense tools"],
    current_processes: "Manages calendars, travel bookings, expense reports, office administration, and coordinates between functional leads and office MD.",
    metadata: {},
    created_at: "2026-03-31T00:00:00Z",
  },
  {
    id: "role-008",
    project_id: TEST_PROJECT.id,
    title: "Chief Operating Officer",
    department: "Leadership",
    level: "executive",
    headcount: 1,
    current_tools: ["Executive dashboards", "PowerPoint", "Board reporting pack"],
    current_processes: "Oversees firm-wide operations, sets operational strategy, manages office MDs, accountable to the board for operational efficiency.",
    metadata: {},
    created_at: "2026-03-31T00:00:00Z",
  },
];

const TEST_DIMENSIONS: ChangeDimension[] = [
  {
    id: "dim-001",
    project_id: TEST_PROJECT.id,
    dimension_type: "process",
    current_state:
      "Each office runs independent month-end close, AP/AR, payroll, and reporting processes. Finance teams use local spreadsheets and tools.",
    future_state:
      "Centralized shared services centers handle all transactional finance. Standardized month-end close reduced from 12 days to 5. Single chart of accounts across all offices.",
    affected_role_ids: [],
    created_at: "2026-03-31T00:00:00Z",
  },
  {
    id: "dim-002",
    project_id: TEST_PROJECT.id,
    dimension_type: "technology",
    current_state:
      "Mix of QuickBooks, Sage, and custom Access databases across offices. No unified ERP.",
    future_state:
      "SAP S/4HANA as single ERP. Concur for expenses. SuccessFactors for HR. All offices on same system by Q3.",
    affected_role_ids: [],
    created_at: "2026-03-31T00:00:00Z",
  },
  {
    id: "dim-003",
    project_id: TEST_PROJECT.id,
    dimension_type: "structure",
    current_state:
      "Each office has its own finance team, HR team, and IT support reporting to the Office MD.",
    future_state:
      "Finance, HR, and IT report into functional shared services leaders. Office MDs retain P&L ownership but lose direct control over support functions. Three shared services hubs: New York, London, Singapore.",
    affected_role_ids: [],
    created_at: "2026-03-31T00:00:00Z",
  },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const OUTPUT_DIR = path.resolve(process.cwd(), "test-outputs");

function saveOutput(filename: string, data: unknown) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  const filepath = path.join(OUTPUT_DIR, filename);
  fs.writeFileSync(filepath, JSON.stringify(data, null, 2), "utf-8");
  console.log(`  Saved → ${filepath}`);
}

function elapsed(startMs: number): string {
  return `${((Date.now() - startMs) / 1000).toFixed(1)}s`;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function main() {
  console.log("=".repeat(60));
  console.log("AI Engine Integration Test");
  console.log("=".repeat(60));

  if (!process.env.ANTHROPIC_API_KEY) {
    console.error(
      "\nERROR: ANTHROPIC_API_KEY not set.\n" +
        "Set it in .env.local or export it before running this script.\n"
    );
    process.exit(1);
  }

  console.log(`\nProject: ${TEST_PROJECT.name}`);
  console.log(`Roles: ${TEST_ROLES.length}`);
  console.log(`Dimensions: ${TEST_DIMENSIONS.length}`);
  console.log(`Output dir: ${OUTPUT_DIR}\n`);

  let totalTokens = 0;
  const totalStart = Date.now();

  // -----------------------------------------------------------------------
  // Step 1: Change Analysis
  // -----------------------------------------------------------------------

  console.log("─".repeat(60));
  console.log("STEP 1: Change Analysis");
  console.log("─".repeat(60));

  let changeAnalysis: ChangeAnalysisResponse;

  const step1Start = Date.now();
  try {
    const prompt = buildChangeAnalysisPrompt(TEST_PROJECT, TEST_DIMENSIONS);
    console.log(`  System prompt: ${prompt.system.length} chars`);
    console.log(`  User prompt: ${prompt.user.length} chars`);

    const res = await callClaude(prompt.system, prompt.user);
    console.log(`  Raw response: ${res.content.length} chars (${res.inputTokens}+${res.outputTokens} tokens, ${res.latencyMs}ms)`);
    console.log(`  Time: ${elapsed(step1Start)}`);

    changeAnalysis = parseChangeAnalysis(res.content);
    console.log(`  Parse: SUCCESS`);
    console.log(`  Categories: ${changeAnalysis.change_categories.length}`);
    console.log(`  Process impacts: ${changeAnalysis.process_impacts.length}`);
    console.log(`  Technology impacts: ${changeAnalysis.technology_impacts.length}`);
    console.log(`  Structural impacts: ${changeAnalysis.structural_impacts.length}`);
    console.log(`  Risks: ${changeAnalysis.key_risks.length}`);
    console.log(`  Adoption barriers: ${changeAnalysis.adoption_barriers.length}`);
    console.log(`  Quick wins: ${changeAnalysis.quick_wins.length}`);

    // Validate quick wins
    console.log(`\n  Quick wins validation:`);
    for (const qw of changeAnalysis.quick_wins) {
      const effortOk = qw.effort_level === "low";
      const daysOk = [7, 14, 21, 30].includes(qw.timeline_days);
      const flag = (!effortOk ? " [FAIL: effort not low]" : "") + (!daysOk ? ` [FAIL: timeline_days=${qw.timeline_days}]` : "");
      console.log(`    ${effortOk && daysOk ? "PASS" : "FAIL"} | ${qw.timeline_days}d | effort=${qw.effort_level} | "${qw.action}"${flag}`);
    }

    saveOutput("test-output-analysis.json", changeAnalysis);
  } catch (err) {
    logError("Step 1", err);
    process.exit(1);
  }

  // -----------------------------------------------------------------------
  // Step 2: Role Mapping
  // -----------------------------------------------------------------------

  console.log("\n" + "─".repeat(60));
  console.log("STEP 2: Role Mapping");
  console.log("─".repeat(60));

  let roleMappings: RoleMappingEntry[];

  const step2Start = Date.now();
  try {
    const prompt = buildRoleMappingPrompt(TEST_ROLES, changeAnalysis);
    console.log(`  System prompt: ${prompt.system.length} chars`);
    console.log(`  User prompt: ${prompt.user.length} chars`);

    const res2 = await callClaude(prompt.system, prompt.user);
    console.log(`  Raw response: ${res2.content.length} chars (${res2.inputTokens}+${res2.outputTokens} tokens, ${res2.latencyMs}ms)`);
    console.log(`  Time: ${elapsed(step2Start)}`);

    const result = parseRoleMapping(res2.content);
    roleMappings = result.role_mappings;
    console.log(`  Parse: SUCCESS`);
    console.log(`  Mappings: ${roleMappings.length}`);

    for (const m of roleMappings) {
      const role = TEST_ROLES.find((r) => r.id === m.role_id);
      console.log(
        `    ${(role?.title ?? m.role_id).padEnd(30)} impact=${m.impact_level.padEnd(7)} resistance=${m.resistance_likelihood.padEnd(7)} type=${m.resistance_type}`
      );
    }

    saveOutput("test-output-mapping.json", result);
  } catch (err) {
    logError("Step 2", err);
    process.exit(1);
  }

  // -----------------------------------------------------------------------
  // Step 3: Impact Generation (all 8 roles)
  // -----------------------------------------------------------------------

  console.log("\n" + "─".repeat(60));
  console.log("STEP 3: Impact Generation (8 roles)");
  console.log("─".repeat(60));

  const impacts: Record<string, ImpactGenerationResponse> = {};
  const mappingByRoleId = new Map(roleMappings.map((m) => [m.role_id, m]));

  for (const role of TEST_ROLES) {
    const mapping = mappingByRoleId.get(role.id);
    if (!mapping) {
      console.log(`  ${role.title}: SKIPPED (no mapping)`);
      continue;
    }

    const roleStart = Date.now();
    console.log(`\n  Generating: ${role.title}...`);

    try {
      const prompt = buildImpactGenerationPrompt(
        TEST_PROJECT,
        role,
        changeAnalysis,
        mapping
      );

      const impactRes = await callClaude(prompt.system, prompt.user);
      console.log(`    Raw response: ${impactRes.content.length} chars (${impactRes.inputTokens}+${impactRes.outputTokens} tokens)`);
      console.log(`    Time: ${elapsed(roleStart)}`);

      const impact = parseImpactGeneration(impactRes.content);
      impacts[role.id] = impact;
      console.log(`    Parse: SUCCESS`);
      console.log(`    What changes: ${impact.what_changes.length} items`);
      console.log(`    What stays: ${impact.what_stays_same.length} items`);
      console.log(`    New tools: ${impact.new_tools.length}`);
      console.log(`    Training needs: ${impact.training_needs.length}`);
      console.log(`    Key message: "${impact.key_message.slice(0, 80)}..."`);
    } catch (err) {
      logError(`  ${role.title}`, err);
      // Continue with other roles
    }
  }

  saveOutput("test-output-impacts.json", impacts);
  console.log(`\n  Total impacts generated: ${Object.keys(impacts).length}/8`);

  // -----------------------------------------------------------------------
  // Step 4: Leadership Announcement
  // -----------------------------------------------------------------------

  console.log("\n" + "─".repeat(60));
  console.log("STEP 4: Leadership Announcement");
  console.log("─".repeat(60));

  const commsStart1 = Date.now();
  try {
    const prompt = buildCommsGenerationPrompt(
      TEST_PROJECT,
      "All employees",
      "formal",
      "leadership"
    );

    const commsRes1 = await callClaude(prompt.system, prompt.user);
    console.log(`  Raw response: ${commsRes1.content.length} chars (${commsRes1.inputTokens}+${commsRes1.outputTokens} tokens)`);
    console.log(`  Time: ${elapsed(commsStart1)}`);

    const result = parseCommsGeneration(commsRes1.content, TEST_PROJECT);
    console.log(`  Parse: SUCCESS`);
    console.log(`  Subject: "${result.subject}"`);
    console.log(`  Body: ${result.body.length} chars`);
    console.log(`  Key points: ${result.key_points.length}`);
    console.log(`  Delivery: ${result.suggested_delivery_method}`);

    // Date validation
    if (result._dateValidation) {
      console.log(`  Date validation: ${result._dateValidation.isValid ? "PASS" : "FLAGS FOUND"}`);
      for (const flag of result._dateValidation.flaggedDates) {
        console.log(`    ${flag.issue}: "${flag.dateFound}" in: "${flag.location.slice(0, 80)}..."`);
      }
    }

    // Check closing paragraph
    const paragraphs = result.body.split("\n").filter((p: string) => p.trim().length > 0);
    const closing = paragraphs[paragraphs.length - 1] ?? "";
    const aspirational = ["together we will", "brighter future", "building together", "our future is bright"];
    const hasAspirational = aspirational.some((phrase) => closing.toLowerCase().includes(phrase));
    console.log(`  Closing check: ${hasAspirational ? "FAIL (aspirational language found)" : "PASS"}`);
    console.log(`  Closing preview: "${closing.slice(0, 120)}..."`);

    saveOutput("test-output-comms-leadership.json", result);
  } catch (err) {
    logError("Leadership comms", err);
  }

  // -----------------------------------------------------------------------
  // Step 5: Persona FAQ for Finance Analyst
  // -----------------------------------------------------------------------

  console.log("\n" + "─".repeat(60));
  console.log("STEP 5: Persona FAQ — Finance Analyst");
  console.log("─".repeat(60));

  const commsStart2 = Date.now();
  try {
    const financeAnalystImpact = impacts["role-002"];
    const prompt = buildCommsGenerationPrompt(
      TEST_PROJECT,
      "Finance Analyst",
      "conversational",
      "persona_faq",
      financeAnalystImpact
    );

    const commsRes2 = await callClaude(prompt.system, prompt.user);
    console.log(`  Raw response: ${commsRes2.content.length} chars (${commsRes2.inputTokens}+${commsRes2.outputTokens} tokens)`);
    console.log(`  Time: ${elapsed(commsStart2)}`);

    const result = parseCommsGeneration(commsRes2.content, TEST_PROJECT);
    console.log(`  Parse: SUCCESS`);
    console.log(`  Subject: "${result.subject}"`);
    console.log(`  Body: ${result.body.length} chars`);
    console.log(`  Key points: ${result.key_points.length}`);

    // Date validation
    if (result._dateValidation) {
      console.log(`  Date validation: ${result._dateValidation.isValid ? "PASS" : "FLAGS FOUND"}`);
      for (const flag of result._dateValidation.flaggedDates) {
        console.log(`    ${flag.issue}: "${flag.dateFound}" in: "${flag.location.slice(0, 80)}..."`);
      }
    }

    saveOutput("test-output-comms-faq.json", result);
  } catch (err) {
    logError("FAQ comms", err);
  }

  // -----------------------------------------------------------------------
  // Summary
  // -----------------------------------------------------------------------

  console.log("\n" + "=".repeat(60));
  console.log("SUMMARY");
  console.log("=".repeat(60));
  console.log(`  Total time: ${elapsed(totalStart)}`);
  console.log(`  Files saved to: ${OUTPUT_DIR}/`);
  console.log(
    `  Impacts generated: ${Object.keys(impacts).length}/${TEST_ROLES.length}`
  );
  console.log("=".repeat(60));
}

function logError(label: string, err: unknown) {
  if (err instanceof ParseError) {
    console.error(`  ${label}: PARSE FAILED`);
    console.error(`    ${err.message}`);
    console.error(`    Raw preview: ${err.rawPreview}`);
  } else if (err instanceof Error) {
    console.error(`  ${label}: ERROR — ${err.message}`);
  } else {
    console.error(`  ${label}: ERROR — ${String(err)}`);
  }
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
