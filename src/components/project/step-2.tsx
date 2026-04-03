import { Input } from "@/components/ui/input";
import { ExpandableTextarea } from "@/components/ui/expandable-textarea";
import { useProjectStore } from "@/stores/project-store";

export function Step2() {
  const { step1, step2, updateStep2 } = useProjectStore();

  const dateError = getDateError(step2.timelineStart, step2.timelineEnd);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-semibold text-bone-50">
          Why is it happening?
        </h2>
        <p className="mt-1 text-sm text-bone-200">
          Articulate the business case and set the timeline.
        </p>
      </div>

      <ExpandableTextarea
        id="strategic-rationale"
        label="Strategic rationale"
        placeholder="e.g., 15-20% higher costs than competitors, can't report consolidated financials"
        value={step2.strategicRationale}
        onChange={(value) => updateStep2({ strategicRationale: value })}
        expandField="rationale"
        expandContext={{ projectDescription: step1.description }}
        rows={3}
        hint="Summarize the business case briefly. Shift will expand it into a full rationale."
      />

      <div className="grid grid-cols-2 gap-4">
        <Input
          id="timeline-start"
          label="Start date"
          type="date"
          value={step2.timelineStart}
          onChange={(e) => updateStep2({ timelineStart: e.target.value })}
        />
        <Input
          id="timeline-end"
          label="End date"
          type="date"
          value={step2.timelineEnd}
          onChange={(e) => updateStep2({ timelineEnd: e.target.value })}
        />
      </div>

      {dateError && (
        <p className="text-sm text-red-500">{dateError}</p>
      )}
    </div>
  );
}

function getDateError(start: string, end: string): string | null {
  if (!start || !end) return null;
  if (end <= start) return "End date must be after start date.";
  return null;
}

export function isStep2Valid(
  strategicRationale: string,
  timelineStart: string,
  timelineEnd: string
): boolean {
  if (!strategicRationale.trim()) return false;
  if (timelineStart && timelineEnd && timelineEnd <= timelineStart) return false;
  return true;
}
