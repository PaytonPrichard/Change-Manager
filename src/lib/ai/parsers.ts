import type { z } from "zod";
import type { ChangeAnalysisResponse } from "@/types/ai";
import type { RoleMappingResponse } from "@/types/ai";
import type { ImpactGenerationResponse } from "@/types/ai";
import type {
  CommsGenerationResponse,
  DateValidationResult,
  DateValidationFlag,
} from "@/types/ai";
import type { Project } from "@/types";
import {
  changeAnalysisResponseSchema,
  roleMappingResponseSchema,
  impactGenerationResponseSchema,
  commsGenerationResponseSchema,
} from "@/lib/validations";

// ---------------------------------------------------------------------------
// JSON extraction helpers
// ---------------------------------------------------------------------------

/**
 * Attempt to parse raw text as JSON. If that fails, try to extract a
 * JSON block from markdown fences (```json ... ``` or ``` ... ```).
 */
function extractJson(raw: string): unknown {
  const trimmed = raw.trim();

  // Fast path: raw text is valid JSON
  try {
    return JSON.parse(trimmed);
  } catch {
    // Fall through to fence extraction
  }

  // Look for fenced code block
  const fenceMatch = trimmed.match(/```(?:json)?\s*\n?([\s\S]*?)\n?\s*```/);
  if (fenceMatch) {
    try {
      return JSON.parse(fenceMatch[1].trim());
    } catch {
      // Fall through to error
    }
  }

  // Last resort: find the first { ... } or [ ... ] span
  const braceStart = trimmed.indexOf("{");
  const bracketStart = trimmed.indexOf("[");
  const start =
    braceStart === -1
      ? bracketStart
      : bracketStart === -1
        ? braceStart
        : Math.min(braceStart, bracketStart);

  if (start !== -1) {
    const openChar = trimmed[start];
    const closeChar = openChar === "{" ? "}" : "]";
    const end = trimmed.lastIndexOf(closeChar);
    if (end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1));
      } catch {
        // Fall through to error
      }
    }
  }

  throw new ParseError(
    "Could not extract valid JSON from AI response",
    trimmed.slice(0, 200)
  );
}

/**
 * Validate parsed JSON against a Zod schema and return the typed result.
 */
function validate<T>(
  data: unknown,
  schema: z.ZodType<T>,
  label: string
): T {
  const result = schema.safeParse(data);
  if (result.success) return result.data;

  const issues = result.error.issues
    .slice(0, 5)
    .map((i) => `  ${i.path.join(".")}: ${i.message}`)
    .join("\n");

  throw new ParseError(
    `${label} validation failed:\n${issues}`,
    JSON.stringify(data).slice(0, 300)
  );
}

// ---------------------------------------------------------------------------
// Error class
// ---------------------------------------------------------------------------

export class ParseError extends Error {
  public readonly rawPreview: string;

  constructor(message: string, rawPreview: string) {
    super(message);
    this.name = "ParseError";
    this.rawPreview = rawPreview;
  }
}

// ---------------------------------------------------------------------------
// Date validation for communications
// ---------------------------------------------------------------------------

// Month names and abbreviations
const MONTHS: Record<string, number> = {
  january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
  july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
  jan: 0, feb: 1, mar: 2, apr: 3, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
};

const QUARTER_START_MONTH: Record<string, number> = {
  q1: 0, q2: 3, q3: 6, q4: 9,
};

const SEASON_MONTH: Record<string, number> = {
  spring: 3, summer: 6, fall: 8, autumn: 8, winter: 0,
};

// Patterns that match date-like strings in text
const DATE_PATTERNS: { regex: RegExp; parse: (match: RegExpMatchArray) => Date | null }[] = [
  // ISO: 2026-01-15
  {
    regex: /\b(\d{4})-(\d{2})-(\d{2})\b/g,
    parse: (m) => new Date(parseInt(m[1]), parseInt(m[2]) - 1, parseInt(m[3])),
  },
  // US: 01/15/2026 or 1/15/2026
  {
    regex: /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/g,
    parse: (m) => new Date(parseInt(m[3]), parseInt(m[1]) - 1, parseInt(m[2])),
  },
  // Month Day, Year: January 15, 2026
  {
    regex: /\b(January|February|March|April|May|June|July|August|September|October|November|December)\s+(\d{1,2}),?\s+(\d{4})\b/gi,
    parse: (m) => {
      const month = MONTHS[m[1].toLowerCase()];
      return month !== undefined ? new Date(parseInt(m[3]), month, parseInt(m[2])) : null;
    },
  },
  // Quarter-year: Q3 2027 or Q1 2026
  {
    regex: /\b(Q[1-4])\s+(\d{4})\b/gi,
    parse: (m) => {
      const month = QUARTER_START_MONTH[m[1].toLowerCase()];
      return month !== undefined ? new Date(parseInt(m[2]), month, 1) : null;
    },
  },
  // Month Year: March 2026 or Mar 2026
  {
    regex: /\b(January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+(\d{4})\b/gi,
    parse: (m) => {
      const month = MONTHS[m[1].toLowerCase()];
      return month !== undefined ? new Date(parseInt(m[2]), month, 1) : null;
    },
  },
  // Season Year: Fall 2026, Spring 2027
  {
    regex: /\b(Spring|Summer|Fall|Autumn|Winter)\s+(\d{4})\b/gi,
    parse: (m) => {
      const month = SEASON_MONTH[m[1].toLowerCase()];
      return month !== undefined ? new Date(parseInt(m[2]), month, 1) : null;
    },
  },
];

function getSentence(text: string, index: number): string {
  // Find the sentence boundaries around the match
  let start = text.lastIndexOf(".", index - 1);
  start = start === -1 ? 0 : start + 1;
  let end = text.indexOf(".", index);
  end = end === -1 ? text.length : end + 1;
  return text.slice(start, end).trim();
}

export function validateCommunicationDates(
  communication: CommsGenerationResponse,
  project: Project
): DateValidationResult {
  const flags: DateValidationFlag[] = [];
  const body = communication.body;

  const projectStart = project.timeline_start
    ? new Date(project.timeline_start)
    : null;
  const projectEnd = project.timeline_end
    ? new Date(project.timeline_end)
    : null;

  // 6 months after project end
  const sixMonthsAfterEnd = projectEnd
    ? new Date(projectEnd.getFullYear(), projectEnd.getMonth() + 6, projectEnd.getDate())
    : null;

  for (const pattern of DATE_PATTERNS) {
    // Reset regex state for each run
    const regex = new RegExp(pattern.regex.source, pattern.regex.flags);
    let match: RegExpExecArray | null;

    while ((match = regex.exec(body)) !== null) {
      const dateStr = match[0];
      const parsed = pattern.parse(match);

      if (!parsed || isNaN(parsed.getTime())) {
        flags.push({
          dateFound: dateStr,
          location: getSentence(body, match.index),
          issue: "unverifiable",
        });
        continue;
      }

      if (projectStart && parsed < projectStart) {
        flags.push({
          dateFound: dateStr,
          location: getSentence(body, match.index),
          issue: "before_start",
        });
      } else if (sixMonthsAfterEnd && parsed > sixMonthsAfterEnd) {
        flags.push({
          dateFound: dateStr,
          location: getSentence(body, match.index),
          issue: "after_end",
        });
      }
    }
  }

  return {
    isValid: flags.length === 0,
    flaggedDates: flags,
  };
}

// ---------------------------------------------------------------------------
// Exported parsers
// ---------------------------------------------------------------------------

export function parseChangeAnalysis(raw: string): ChangeAnalysisResponse {
  const data = extractJson(raw);
  return validate(data, changeAnalysisResponseSchema, "Change analysis");
}

export function parseRoleMapping(raw: string): RoleMappingResponse {
  const data = extractJson(raw);
  return validate(data, roleMappingResponseSchema, "Role mapping");
}

export function parseImpactGeneration(raw: string): ImpactGenerationResponse {
  const data = extractJson(raw);
  return validate(data, impactGenerationResponseSchema, "Impact generation");
}

export function parseCommsGeneration(
  raw: string,
  project?: Project
): CommsGenerationResponse {
  const data = extractJson(raw);
  const parsed = validate(data, commsGenerationResponseSchema, "Comms generation");
  const result: CommsGenerationResponse = { ...parsed };

  if (project) {
    result._dateValidation = validateCommunicationDates(result, project);
  }

  return result;
}
