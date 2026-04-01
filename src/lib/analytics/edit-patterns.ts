/**
 * Aggregate analytics queries for edit patterns.
 * Returns behavioral metrics only. No content, no project names,
 * no role titles in the output.
 */

import { createClient } from "@/lib/supabase/server";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface FieldEditScore {
  field_name: string;
  edit_count: number;
  avg_magnitude: number;
  avg_edit_time_seconds: number;
  composite_score: number; // frequency * avg_magnitude
}

export interface EditTimeByField {
  field_name: string;
  avg_seconds: number;
  edit_count: number;
}

export interface RegenReasonCount {
  reason_category: string;
  count: number;
}

// ---------------------------------------------------------------------------
// Queries
// ---------------------------------------------------------------------------

/**
 * Fields ranked by a composite score of edit frequency * average magnitude.
 * High score = the AI consistently gets this wrong.
 */
export async function getMostEditedFields(
  userId: string
): Promise<FieldEditScore[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("ai_output_edits")
    .select("field_name, edit_magnitude, time_to_edit_seconds")
    .eq("user_id", userId);

  if (error || !data || data.length === 0) return [];

  // Group by field_name
  const grouped = new Map<
    string,
    { magnitudes: number[]; times: number[] }
  >();

  for (const row of data) {
    const existing = grouped.get(row.field_name) ?? {
      magnitudes: [],
      times: [],
    };
    existing.magnitudes.push(row.edit_magnitude);
    existing.times.push(row.time_to_edit_seconds);
    grouped.set(row.field_name, existing);
  }

  const results: FieldEditScore[] = [];
  for (const [field_name, { magnitudes, times }] of grouped) {
    const editCount = magnitudes.length;
    const avgMagnitude =
      magnitudes.reduce((a, b) => a + b, 0) / editCount;
    const avgTime = times.reduce((a, b) => a + b, 0) / editCount;

    results.push({
      field_name,
      edit_count: editCount,
      avg_magnitude: Math.round(avgMagnitude * 100) / 100,
      avg_edit_time_seconds: Math.round(avgTime),
      composite_score:
        Math.round(editCount * avgMagnitude * 100) / 100,
    });
  }

  return results.sort((a, b) => b.composite_score - a.composite_score);
}

/**
 * Average time-to-edit in seconds, grouped by field.
 */
export async function getAvgEditTimeByField(
  userId: string
): Promise<EditTimeByField[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("ai_output_edits")
    .select("field_name, time_to_edit_seconds")
    .eq("user_id", userId);

  if (error || !data || data.length === 0) return [];

  const grouped = new Map<string, number[]>();
  for (const row of data) {
    const times = grouped.get(row.field_name) ?? [];
    times.push(row.time_to_edit_seconds);
    grouped.set(row.field_name, times);
  }

  const results: EditTimeByField[] = [];
  for (const [field_name, times] of grouped) {
    results.push({
      field_name,
      avg_seconds: Math.round(times.reduce((a, b) => a + b, 0) / times.length),
      edit_count: times.length,
    });
  }

  return results.sort((a, b) => b.avg_seconds - a.avg_seconds);
}

/**
 * Count of regenerations by reason category.
 */
export async function getRegenerationReasons(
  userId: string
): Promise<RegenReasonCount[]> {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("ai_regenerations")
    .select("reason_category")
    .eq("user_id", userId);

  if (error || !data || data.length === 0) return [];

  const counts = new Map<string, number>();
  for (const row of data) {
    counts.set(
      row.reason_category,
      (counts.get(row.reason_category) ?? 0) + 1
    );
  }

  return [...counts.entries()]
    .map(([reason_category, count]) => ({ reason_category, count }))
    .sort((a, b) => b.count - a.count);
}
