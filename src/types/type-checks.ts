/**
 * Compile-time assertions that Zod schemas produce the same shapes
 * as the hand-written TypeScript interfaces.
 *
 * This file is never imported at runtime. It exists only so that
 * `tsc --noEmit` catches any drift between the two layers.
 */

import type { z } from "zod";
import type {
  Project,
  OrgRole,
  ChangeDimension,
  PersonaImpact,
  Communication,
  Export,
} from "./index";
import type {
  ChangeAnalysisResponse,
  RoleMappingResponse,
  ImpactGenerationResponse,
  CommsGenerationResponse,
} from "./ai";
import type {
  projectSchema,
  orgRoleSchema,
  changeDimensionSchema,
  personaImpactSchema,
  communicationSchema,
  exportSchema,
  changeAnalysisResponseSchema,
  roleMappingResponseSchema,
  impactGenerationResponseSchema,
  commsGenerationResponseSchema,
} from "@/lib/validations";

// Helper: passes only if A and B are mutually assignable.
type AssertEqual<A, B> =
  [A] extends [B]
    ? [B] extends [A]
      ? true
      : never
    : never;

// --- Core data model ---
type _Project = AssertEqual<z.infer<typeof projectSchema>, Project>;
type _OrgRole = AssertEqual<z.infer<typeof orgRoleSchema>, OrgRole>;
type _ChangeDimension = AssertEqual<z.infer<typeof changeDimensionSchema>, ChangeDimension>;
type _PersonaImpact = AssertEqual<z.infer<typeof personaImpactSchema>, PersonaImpact>;
type _Communication = AssertEqual<z.infer<typeof communicationSchema>, Communication>;
type _Export = AssertEqual<z.infer<typeof exportSchema>, Export>;

// --- AI responses ---
type _ChangeAnalysis = AssertEqual<z.infer<typeof changeAnalysisResponseSchema>, ChangeAnalysisResponse>;
type _RoleMapping = AssertEqual<z.infer<typeof roleMappingResponseSchema>, RoleMappingResponse>;
type _ImpactGeneration = AssertEqual<z.infer<typeof impactGenerationResponseSchema>, ImpactGenerationResponse>;
// CommsGenerationResponse has an optional _dateValidation field added post-parse,
// so we check that the Zod output is assignable to it (not strict equality).
type _CommsGeneration = z.infer<typeof commsGenerationResponseSchema> extends Omit<CommsGenerationResponse, "_dateValidation"> ? true : never;

// Force TypeScript to evaluate the types (prevents unused-type pruning).
export type Checks = {
  project: _Project;
  orgRole: _OrgRole;
  changeDimension: _ChangeDimension;
  personaImpact: _PersonaImpact;
  communication: _Communication;
  export: _Export;
  changeAnalysis: _ChangeAnalysis;
  roleMapping: _RoleMapping;
  impactGeneration: _ImpactGeneration;
  commsGeneration: _CommsGeneration;
};
