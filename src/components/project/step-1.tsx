import { Input } from "@/components/ui/input";
import { ExpandableTextarea } from "@/components/ui/expandable-textarea";
import { useProjectStore } from "@/stores/project-store";
import type { ChangeType } from "@/types";

const changeTypes: { value: ChangeType; label: string; description: string }[] = [
  {
    value: "process",
    label: "Process",
    description: "How work gets done is changing.",
  },
  {
    value: "technology",
    label: "Technology",
    description: "New systems or tools are being introduced.",
  },
  {
    value: "structure",
    label: "Structure",
    description: "Teams, roles, or reporting lines are shifting.",
  },
  {
    value: "mixed",
    label: "Mixed",
    description: "Multiple dimensions are changing at once.",
  },
];

export function Step1() {
  const { step1, updateStep1 } = useProjectStore();

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-semibold text-bone-50">
          What&apos;s changing?
        </h2>
        <p className="mt-1 text-sm text-bone-200">
          Name the transformation and describe it at a high level.
        </p>
      </div>

      <Input
        id="project-name"
        label="Project name"
        placeholder="e.g., Accelerate 2030 Implementation"
        value={step1.name}
        onChange={(e) => updateStep1({ name: e.target.value })}
        required
      />

      <div>
        <p className="mb-3 text-sm font-medium text-bone-100">
          Type of change
        </p>
        <div className="grid grid-cols-2 gap-3">
          {changeTypes.map((ct) => {
            const selected = step1.changeType === ct.value;
            return (
              <button
                key={ct.value}
                type="button"
                onClick={() => updateStep1({ changeType: ct.value })}
                className={`rounded border p-4 text-left transition-colors ${
                  selected
                    ? "border-amber-500 bg-amber-500/10"
                    : "border-navy-700 bg-navy-800 hover:border-navy-700/80 hover:bg-navy-800/80"
                }`}
              >
                <p
                  className={`text-sm font-medium ${
                    selected ? "text-amber-500" : "text-bone-100"
                  }`}
                >
                  {ct.label}
                </p>
                <p className="mt-0.5 text-xs text-bone-200">
                  {ct.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      <ExpandableTextarea
        id="project-description"
        label="Description"
        placeholder="e.g., Moving from 12 independent offices to 3 shared services centers with a single ERP"
        value={step1.description}
        onChange={(value) => updateStep1({ description: value })}
        expandField="description"
        expandContext={{ changeType: step1.changeType }}
        rows={3}
        hint="Describe the change in a sentence or two. Be as brief as you want — Shift will expand it."
      />
    </div>
  );
}
