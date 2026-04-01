import { useEffect } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useProjectStore } from "@/stores/project-store";
import type { ChangeType, DimensionType, CreateChangeDimension } from "@/types";

// ---------------------------------------------------------------------------
// Map changeType → which dimension sections to seed
// ---------------------------------------------------------------------------

const DIMENSION_CONFIG: Record<
  ChangeType,
  { type: DimensionType; label: string }[]
> = {
  process: [{ type: "process", label: "Process Changes" }],
  technology: [{ type: "technology", label: "Technology Changes" }],
  structure: [{ type: "structure", label: "Structural Changes" }],
  mixed: [
    { type: "process", label: "Process Changes" },
    { type: "technology", label: "Technology Changes" },
    { type: "structure", label: "Structural Changes" },
  ],
};

const PLACEHOLDERS: Record<DimensionType, { current: string; future: string }> = {
  process: {
    current:
      "e.g., Quarterly budgets are built in spreadsheets, routed by email, and approved verbally in leadership meetings.",
    future:
      "e.g., Budgets will be built in Workday Adaptive Planning with automated routing and digital approvals.",
  },
  technology: {
    current:
      "e.g., Sales reps use a legacy CRM with manual data entry and no mobile access.",
    future:
      "e.g., Sales will move to Salesforce with automated lead scoring, mobile app, and real-time dashboards.",
  },
  structure: {
    current:
      "e.g., Regional teams report to local GMs with independent P&L ownership.",
    future:
      "e.g., Teams will move to a matrix structure with functional leaders and a shared services center.",
  },
};

// ---------------------------------------------------------------------------
// Step 4 root
// ---------------------------------------------------------------------------

export function Step4() {
  const changeType = useProjectStore((s) => s.step1.changeType);
  const changeDimensions = useProjectStore((s) => s.changeDimensions);
  const addChangeDimension = useProjectStore((s) => s.addChangeDimension);
  const removeChangeDimension = useProjectStore((s) => s.removeChangeDimension);

  // Seed dimensions when the user arrives at this step with none yet.
  useEffect(() => {
    if (changeDimensions.length > 0) return;
    DIMENSION_CONFIG[changeType].forEach((cfg) => {
      addChangeDimension({
        dimension_type: cfg.type,
        current_state: "",
        future_state: "",
      });
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Group dimensions by type for section headers.
  const sections = buildSections(changeDimensions, changeType);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-semibold text-bone-50">
          Current vs Future State
        </h2>
        <p className="mt-1 text-sm text-bone-200">
          Describe what exists today and what will replace it.
        </p>
      </div>

      {sections.map((section) => (
        <div key={section.type} className="space-y-4">
          <h3 className="text-sm font-medium uppercase tracking-wider text-bone-200">
            {section.label}
          </h3>

          {section.items.map((item) => (
            <DimensionRow
              key={item.storeIndex}
              storeIndex={item.storeIndex}
              dimensionType={section.type}
              showRemove={section.items.length > 1}
            />
          ))}

          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              addChangeDimension({
                dimension_type: section.type,
                current_state: "",
                future_state: "",
              })
            }
          >
            + Add another {section.label.toLowerCase().replace(" changes", "")} dimension
          </Button>
        </div>
      ))}

      {/* Let the user add a dimension type not originally seeded */}
      <AddDimensionTypeButton
        changeDimensions={changeDimensions}
        changeType={changeType}
        onAdd={addChangeDimension}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Single dimension row: side-by-side textareas
// ---------------------------------------------------------------------------

function DimensionRow({
  storeIndex,
  dimensionType,
  showRemove,
}: {
  storeIndex: number;
  dimensionType: DimensionType;
  showRemove: boolean;
}) {
  const dim = useProjectStore((s) => s.changeDimensions[storeIndex]);
  const removeChangeDimension = useProjectStore((s) => s.removeChangeDimension);

  // Direct update via store's set — we only have addChangeDimension and
  // removeChangeDimension, so we update by replacing the whole array slice.
  // Actually, we need an updateChangeDimension action. For now, use a
  // lightweight approach: subscribe to the store and update in place.
  const updateField = useUpdateDimension(storeIndex);

  if (!dim) return null;

  const placeholders = PLACEHOLDERS[dimensionType];

  return (
    <div className="relative rounded border border-navy-700 bg-navy-800/50 p-4">
      {showRemove && (
        <button
          type="button"
          onClick={() => removeChangeDimension(storeIndex)}
          className="absolute right-3 top-3 rounded p-1 text-bone-200/40 hover:bg-navy-700 hover:text-red-500"
          aria-label="Remove dimension"
        >
          <XIcon className="h-3.5 w-3.5" />
        </button>
      )}

      <div className="grid grid-cols-2 gap-4">
        <Textarea
          label="Current state"
          placeholder={placeholders.current}
          rows={4}
          value={dim.current_state}
          onChange={(e) => updateField({ current_state: e.target.value })}
        />
        <Textarea
          label="Future state"
          placeholder={placeholders.future}
          rows={4}
          value={dim.future_state}
          onChange={(e) => updateField({ future_state: e.target.value })}
        />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Hook: update a single changeDimension by index
// ---------------------------------------------------------------------------

function useUpdateDimension(index: number) {
  return useProjectStore((s) => {
    // Return a stable callback that mutates the specific dimension.
    // We reconstruct the array with the updated item via set().
    return (patch: Partial<CreateChangeDimension>) => {
      useProjectStore.setState((state) => ({
        changeDimensions: state.changeDimensions.map((dim, i) =>
          i === index ? { ...dim, ...patch } : dim
        ),
      }));
    };
  });
}

// ---------------------------------------------------------------------------
// Button to add a dimension type that wasn't in the initial seed
// ---------------------------------------------------------------------------

function AddDimensionTypeButton({
  changeDimensions,
  changeType,
  onAdd,
}: {
  changeDimensions: CreateChangeDimension[];
  changeType: ChangeType;
  onAdd: (dim: CreateChangeDimension) => void;
}) {
  // If the user already picked "mixed", all three types were seeded.
  if (changeType === "mixed") return null;

  const existingTypes = new Set(changeDimensions.map((d) => d.dimension_type));
  const allTypes: { type: DimensionType; label: string }[] = [
    { type: "process", label: "process" },
    { type: "technology", label: "technology" },
    { type: "structure", label: "structural" },
  ];
  const missing = allTypes.filter((t) => !existingTypes.has(t.type));

  if (missing.length === 0) return null;

  return (
    <div className="border-t border-navy-700 pt-4">
      <p className="mb-2 text-xs text-bone-200/60">
        Add another dimension type:
      </p>
      <div className="flex gap-2">
        {missing.map((m) => (
          <Button
            key={m.type}
            variant="secondary"
            size="sm"
            onClick={() =>
              onAdd({
                dimension_type: m.type,
                current_state: "",
                future_state: "",
              })
            }
          >
            + {m.label.charAt(0).toUpperCase() + m.label.slice(1)}
          </Button>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

interface Section {
  type: DimensionType;
  label: string;
  items: { storeIndex: number }[];
}

function buildSections(
  dims: CreateChangeDimension[],
  changeType: ChangeType
): Section[] {
  const typeOrder: DimensionType[] = ["process", "technology", "structure"];
  const labelMap: Record<DimensionType, string> = {
    process: "Process Changes",
    technology: "Technology Changes",
    structure: "Structural Changes",
  };

  const grouped = new Map<DimensionType, { storeIndex: number }[]>();
  dims.forEach((dim, i) => {
    const list = grouped.get(dim.dimension_type) ?? [];
    list.push({ storeIndex: i });
    grouped.set(dim.dimension_type, list);
  });

  return typeOrder
    .filter((t) => grouped.has(t))
    .map((t) => ({
      type: t,
      label: labelMap[t],
      items: grouped.get(t)!,
    }));
}

function XIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  );
}
