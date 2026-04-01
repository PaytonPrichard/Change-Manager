export interface PromptVersionInfo {
  version: string;
  updated: string;
}

export const PROMPT_VERSIONS: Record<string, PromptVersionInfo> = {
  change_analysis: { version: "1.1", updated: "2026-03-31" },
  role_mapping: { version: "1.0", updated: "2026-03-31" },
  impact_generation: { version: "1.0", updated: "2026-03-31" },
  comms_generation: { version: "1.1", updated: "2026-03-31" },
};

export function getPromptVersion(promptType: string): string {
  return PROMPT_VERSIONS[promptType]?.version ?? "unknown";
}
