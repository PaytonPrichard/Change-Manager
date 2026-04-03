"use client";

export interface TimelinePhaseData {
  phase: string;
  date_range: string;
  what_happens: string;
}

interface Props {
  phases: TimelinePhaseData[];
}

export function TransformationTimeline({ phases }: Props) {
  if (phases.length === 0) {
    return (
      <div className="rounded border border-navy-700 bg-navy-800 p-4">
        <h3 className="text-sm font-medium text-bone-50">Timeline</h3>
        <p className="mt-3 text-sm text-bone-200/50">
          Run analysis to see the transformation timeline.
        </p>
      </div>
    );
  }

  const now = new Date();

  return (
    <div className="rounded border border-navy-700 bg-navy-800 p-4">
      <h3 className="mb-4 text-sm font-medium text-bone-50">Timeline</h3>
      <div className="relative ml-2 border-l border-navy-700 pl-5">
        {phases.map((phase, i) => {
          const status = getPhaseStatus(phase.date_range, now);

          return (
            <div key={i} className="relative mb-5 last:mb-0">
              {/* Dot */}
              <div
                className={`absolute -left-[23px] top-0.5 h-3 w-3 rounded-full border-2 ${
                  status === "past"
                    ? "border-green-500 bg-green-500"
                    : status === "current"
                      ? "border-amber-500 bg-amber-500"
                      : "border-navy-700 bg-navy-800"
                }`}
              />

              <div
                className={`rounded px-3 py-2 ${
                  status === "current"
                    ? "border-l-2 border-amber-500 bg-amber-500/5"
                    : ""
                }`}
              >
                <div className="flex items-center gap-2">
                  {status === "past" && (
                    <svg className="h-3 w-3 text-green-500" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 8.5 6.5 12 13 4" />
                    </svg>
                  )}
                  <p className={`text-sm font-medium ${
                    status === "current" ? "text-amber-500" : status === "past" ? "text-bone-200/60" : "text-bone-100"
                  }`}>
                    {phase.phase}
                  </p>
                </div>
                <p className={`mt-0.5 text-xs ${status === "current" ? "text-amber-500/70" : "text-bone-200/50"}`}>
                  {phase.date_range}
                </p>
                <p className={`mt-1 text-xs ${status === "past" ? "text-bone-200/40" : "text-bone-200"}`}>
                  {phase.what_happens}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function getPhaseStatus(dateRange: string, now: Date): "past" | "current" | "future" {
  // Try to parse date ranges like "Q1 2026", "April-June 2026", "2026-04-01 to 2026-06-30"
  const dates = dateRange.match(/\d{4}/g);
  if (!dates || dates.length === 0) return "future";

  const year = parseInt(dates[dates.length - 1], 10);
  const currentYear = now.getFullYear();

  // Rough heuristic: check if the year matches or is in the past
  if (year < currentYear) return "past";
  if (year > currentYear + 1) return "future";

  // Check for quarter references
  const quarterMatch = dateRange.match(/Q(\d)/i);
  if (quarterMatch) {
    const q = parseInt(quarterMatch[1], 10);
    const currentQ = Math.ceil((now.getMonth() + 1) / 3);
    if (year < currentYear || (year === currentYear && q < currentQ)) return "past";
    if (year === currentYear && q === currentQ) return "current";
    return "future";
  }

  // Default: if year matches current, it's current
  if (year === currentYear) return "current";
  return "future";
}
