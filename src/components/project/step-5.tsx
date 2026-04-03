import { useProjectStore } from "@/stores/project-store";
import { computeWizardCompleteness, type ProjectCompleteness } from "@/lib/utils/completeness";

const CHANGE_TYPE_LABELS: Record<string, string> = {
  process: "Process",
  technology: "Technology",
  structure: "Structure",
  mixed: "Mixed",
};

const DIMENSION_LABELS: Record<string, string> = {
  process: "Process",
  technology: "Technology",
  structure: "Structural",
};

const STEP_LABELS: Record<string, { label: string; step: number }> = {
  step1: { label: "What's changing", step: 1 },
  step2: { label: "Why", step: 2 },
  step3: { label: "Who's affected", step: 3 },
  step4: { label: "Current vs Future", step: 4 },
};

interface Step5Props {
  onSave: (status: "draft" | "active") => void;
  saving: boolean;
}

export function Step5({ onSave, saving }: Step5Props) {
  const { step1, step2, roles, changeDimensions, setStep, editProjectId } =
    useProjectStore();
  const totalPeople = roles.reduce((sum, r) => sum + r.headcount, 0);
  const isEditMode = !!editProjectId;

  const completeness = computeWizardCompleteness(step1, step2, roles, changeDimensions);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-semibold text-bone-50">
          {isEditMode ? "Review & Save" : "Review & Create"}
        </h2>
        <p className="mt-1 text-sm text-bone-200">
          Review your project. You can save as a draft and complete later.
        </p>
      </div>

      {/* Completeness checklist */}
      <CompletenessChecklist completeness={completeness} onJump={setStep} />

      {/* Save buttons */}
      <SaveActions
        completeness={completeness}
        onSave={onSave}
        saving={saving}
        isEditMode={isEditMode}
      />

      {/* Step 1 summary */}
      <Section title="What's changing" onEdit={() => setStep(1)}>
        <Field label="Project name" value={step1.name || "Not set"} empty={!step1.name} />
        <Field label="Change type" value={CHANGE_TYPE_LABELS[step1.changeType]} />
        <Field label="Description" value={step1.description || "Not set"} empty={!step1.description} />
      </Section>

      {/* Step 2 summary */}
      <Section title="Why" onEdit={() => setStep(2)}>
        <Field label="Strategic rationale" value={step2.strategicRationale || "Not set"} empty={!step2.strategicRationale} />
        <div className="grid grid-cols-2 gap-4">
          <Field label="Start date" value={step2.timelineStart || "Not set"} empty={!step2.timelineStart} />
          <Field label="End date" value={step2.timelineEnd || "Not set"} empty={!step2.timelineEnd} />
        </div>
      </Section>

      {/* Step 3 summary */}
      <Section title="Who's affected" onEdit={() => setStep(3)}>
        {roles.length === 0 ? (
          <p className="text-sm text-bone-200/50">No roles added yet.</p>
        ) : (
          <>
            <p className="mb-3 text-sm text-bone-200">
              {roles.length} {roles.length === 1 ? "role" : "roles"},{" "}
              {totalPeople.toLocaleString()} people
            </p>
            <div className="overflow-x-auto rounded border border-navy-700">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-navy-700 bg-navy-800 text-xs font-medium uppercase tracking-wider text-bone-200">
                    <th className="px-3 py-2">Title</th>
                    <th className="px-3 py-2">Department</th>
                    <th className="px-3 py-2">Level</th>
                    <th className="px-3 py-2 text-right">Headcount</th>
                  </tr>
                </thead>
                <tbody>
                  {roles.map((role, i) => (
                    <tr key={i} className="border-b border-navy-700/50 last:border-b-0">
                      <td className="px-3 py-2 text-bone-50">{role.title}</td>
                      <td className="px-3 py-2 text-bone-200">{role.department}</td>
                      <td className="px-3 py-2 text-bone-200 capitalize">{role.level}</td>
                      <td className="px-3 py-2 text-right text-bone-200">{role.headcount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Section>

      {/* Step 4 summary */}
      <Section title="Current vs Future State" onEdit={() => setStep(4)}>
        {changeDimensions.length === 0 ? (
          <p className="text-sm text-bone-200/50">No change dimensions added yet.</p>
        ) : (
          <div className="space-y-4">
            {changeDimensions.map((dim, i) => (
              <div key={i} className="rounded border border-navy-700 bg-navy-800/50 p-4">
                <p className="mb-2 text-xs font-medium uppercase tracking-wider text-bone-200">
                  {DIMENSION_LABELS[dim.dimension_type] ?? "Unknown"} changes
                </p>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="mb-1 text-xs text-bone-200/60">Current state</p>
                    <p className="text-sm text-bone-100">{truncate(dim.current_state ?? "", 150) || "Not set"}</p>
                  </div>
                  <div>
                    <p className="mb-1 text-xs text-bone-200/60">Future state</p>
                    <p className="text-sm text-bone-100">{truncate(dim.future_state ?? "", 150) || "Not set"}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Completeness checklist
// ---------------------------------------------------------------------------

function CompletenessChecklist({
  completeness,
  onJump,
}: {
  completeness: ProjectCompleteness;
  onJump: (step: number) => void;
}) {
  const entries = Object.entries(completeness.steps) as [string, typeof completeness.steps.step1][];

  return (
    <div className="rounded border border-navy-700 bg-navy-800 p-4">
      <div className="mb-3 flex items-center justify-between">
        <p className="text-xs font-medium uppercase tracking-wider text-bone-200">
          Completion: {completeness.completionPercentage}%
        </p>
        {completeness.analysisReady && (
          <span className="rounded bg-green-500/15 px-2 py-0.5 text-xs font-medium text-green-500">
            Analysis ready
          </span>
        )}
      </div>
      <div className="space-y-2">
        {entries.map(([key, status]) => {
          const info = STEP_LABELS[key];
          if (!info) return null;
          return (
            <div key={key} className="flex items-start gap-2">
              <div className={`mt-0.5 h-4 w-4 shrink-0 rounded-full ${
                status.complete
                  ? "bg-green-500"
                  : status.hasData
                    ? "border-2 border-amber-500"
                    : "bg-navy-700"
              }`}>
                {status.complete && (
                  <svg className="h-4 w-4 text-navy-950" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M4 8.5 6.5 11 12 5" />
                  </svg>
                )}
              </div>
              <div className="flex-1">
                <p className={`text-sm ${status.complete ? "text-bone-100" : "text-bone-200"}`}>
                  {info.label}
                </p>
                {status.missing.length > 0 && (
                  <div className="mt-0.5 flex flex-wrap gap-1">
                    {status.missing.map((item, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => onJump(info.step)}
                        className="text-xs text-amber-500 hover:text-amber-600 hover:underline"
                      >
                        {item}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Save actions
// ---------------------------------------------------------------------------

function SaveActions({
  completeness,
  onSave,
  saving,
  isEditMode,
}: {
  completeness: ProjectCompleteness;
  onSave: (status: "draft" | "active") => void;
  saving: boolean;
  isEditMode: boolean;
}) {
  const primaryLabel = isEditMode ? "Save Changes" : "Create Project";
  const savingLabel = isEditMode ? "Saving..." : "Creating...";
  const draftLabel = isEditMode ? "Save as Draft" : "Save as Draft";
  const draftSavingLabel = isEditMode ? "Saving..." : "Saving...";

  if (completeness.analysisReady) {
    return (
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => onSave("active")}
          disabled={saving}
          className="w-full rounded bg-amber-500 px-4 py-2.5 text-sm font-medium text-navy-950 transition-colors hover:bg-amber-600 disabled:opacity-50"
        >
          {saving ? savingLabel : primaryLabel}
        </button>
        <p className="text-center text-xs text-bone-200/60">
          {isEditMode
            ? "Changes will be saved immediately."
            : "You can run analysis now. Fill in remaining details anytime."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => onSave("draft")}
        disabled={saving}
        className="w-full rounded border border-navy-700 px-4 py-2.5 text-sm font-medium text-bone-100 transition-colors hover:bg-navy-800 disabled:opacity-50"
      >
        {saving ? draftSavingLabel : draftLabel}
      </button>
      <p className="text-center text-xs text-bone-200/60">
        Add at least one role and one complete change dimension to enable analysis.
      </p>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function Section({
  title,
  onEdit,
  children,
}: {
  title: string;
  onEdit: () => void;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded border border-navy-700 bg-navy-800 p-5">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-medium text-bone-50">{title}</h3>
        <button
          type="button"
          onClick={onEdit}
          className="text-xs font-medium text-amber-500 hover:text-amber-600"
        >
          Edit
        </button>
      </div>
      <div className="space-y-3">{children}</div>
    </div>
  );
}

function Field({ label, value, empty }: { label: string; value: string; empty?: boolean }) {
  return (
    <div>
      <p className="text-xs text-bone-200/60">{label}</p>
      <p className={`mt-0.5 text-sm ${empty ? "text-bone-200/40 italic" : "text-bone-100"}`}>
        {value}
      </p>
    </div>
  );
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return text.slice(0, max) + "...";
}
