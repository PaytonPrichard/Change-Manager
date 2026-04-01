/**
 * Privacy-safe edit tracking. Computes behavioral metrics about edits
 * without storing any content. Tracks patterns like "users always
 * rewrite the training_needs section" not "what they changed it to."
 */

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type SourceType = "persona_impact" | "communication" | "change_analysis";
export type EditType = "rewrite" | "addition" | "deletion" | "tone_adjustment";
export type RegenReason =
  | "too_generic"
  | "incorrect_details"
  | "wrong_tone"
  | "missing_information"
  | "other";

export interface ContentActions {
  sentences_added: number;
  sentences_removed: number;
  sentences_modified: number;
  section_length_before: number;
  section_length_after: number;
}

export interface EditMetrics {
  editType: EditType;
  editMagnitude: number;
  contentActions: ContentActions;
}

// ---------------------------------------------------------------------------
// Sentence splitting
// ---------------------------------------------------------------------------

function splitSentences(text: string): string[] {
  if (!text) return [];
  return text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

// ---------------------------------------------------------------------------
// Compute edit metrics from before/after text
// ---------------------------------------------------------------------------

export function computeEditMetrics(
  originalText: string,
  editedText: string
): EditMetrics {
  const beforeLen = originalText.length;
  const afterLen = editedText.length;
  const magnitude = beforeLen === 0 ? (afterLen > 0 ? 2.0 : 1.0) : afterLen / beforeLen;

  const beforeSentences = splitSentences(originalText);
  const afterSentences = splitSentences(editedText);

  // Simple sentence diff: check which sentences from before are missing
  // and which sentences in after are new
  const beforeSet = new Set(beforeSentences.map((s) => s.toLowerCase()));
  const afterSet = new Set(afterSentences.map((s) => s.toLowerCase()));

  let sentencesRemoved = 0;
  let sentencesAdded = 0;
  let sentencesModified = 0;

  for (const s of beforeSentences) {
    if (!afterSet.has(s.toLowerCase())) sentencesRemoved++;
  }
  for (const s of afterSentences) {
    if (!beforeSet.has(s.toLowerCase())) sentencesAdded++;
  }

  // Sentences that were modified = min of added/removed (rest are pure add/remove)
  const modifiedCount = Math.min(sentencesAdded, sentencesRemoved);
  sentencesModified = modifiedCount;
  sentencesAdded -= modifiedCount;
  sentencesRemoved -= modifiedCount;

  // Determine edit type
  let editType: EditType;
  if (magnitude > 1.4 || magnitude < 0.6) {
    editType = "rewrite";
  } else if (magnitude >= 1.0 && editedText.includes(originalText.slice(0, 50))) {
    editType = "addition";
  } else if (magnitude < 1.0) {
    editType = "deletion";
  } else {
    editType = "tone_adjustment";
  }

  return {
    editType,
    editMagnitude: Math.round(magnitude * 100) / 100,
    contentActions: {
      sentences_added: sentencesAdded,
      sentences_removed: sentencesRemoved,
      sentences_modified: sentencesModified,
      section_length_before: beforeLen,
      section_length_after: afterLen,
    },
  };
}

// ---------------------------------------------------------------------------
// API helpers — call from client components
// ---------------------------------------------------------------------------

export async function trackEdit(params: {
  projectId: string;
  sourceType: SourceType;
  sourceId: string;
  fieldName: string;
  originalText: string;
  editedText: string;
  timeToEditSeconds: number;
}): Promise<void> {
  const metrics = computeEditMetrics(params.originalText, params.editedText);

  await fetch("/api/analytics/track-edit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      projectId: params.projectId,
      sourceType: params.sourceType,
      sourceId: params.sourceId,
      fieldName: params.fieldName,
      editType: metrics.editType,
      editMagnitude: metrics.editMagnitude,
      timeToEditSeconds: params.timeToEditSeconds,
      contentActions: metrics.contentActions,
    }),
  });
}

export async function trackAiAdjustment(params: {
  projectId: string;
  sourceId: string;
  fieldName: string;
  adjustmentType: "simplify" | "more_specific" | "change_tone";
  originalLength: number;
  newLength: number;
}): Promise<void> {
  const magnitude =
    params.originalLength === 0
      ? 2.0
      : params.newLength / params.originalLength;

  await fetch("/api/analytics/track-edit", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      projectId: params.projectId,
      sourceType: "communication" as SourceType,
      sourceId: params.sourceId,
      fieldName: params.fieldName,
      editType: "tone_adjustment",
      editMagnitude: Math.round(magnitude * 100) / 100,
      timeToEditSeconds: 0,
      contentActions: {
        sentences_added: 0,
        sentences_removed: 0,
        sentences_modified: 0,
        section_length_before: params.originalLength,
        section_length_after: params.newLength,
      },
    }),
  });
}

export async function trackRegeneration(params: {
  projectId: string;
  sourceType: "persona_impact" | "communication";
  sourceId: string;
  reasonCategory: RegenReason;
}): Promise<void> {
  await fetch("/api/analytics/track-regen", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
}
