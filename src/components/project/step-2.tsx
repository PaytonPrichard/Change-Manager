import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useProjectStore } from "@/stores/project-store";

export function Step2() {
  const { step2, updateStep2 } = useProjectStore();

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

      <Textarea
        id="strategic-rationale"
        label="Strategic rationale"
        placeholder="What's the business case? What happens if the organization doesn't change?"
        rows={5}
        value={step2.strategicRationale}
        onChange={(e) => updateStep2({ strategicRationale: e.target.value })}
        required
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

/** Check if step 2 data is valid enough to proceed. */
export function isStep2Valid(
  strategicRationale: string,
  timelineStart: string,
  timelineEnd: string
): boolean {
  if (!strategicRationale.trim()) return false;
  if (timelineStart && timelineEnd && timelineEnd <= timelineStart) return false;
  return true;
}
