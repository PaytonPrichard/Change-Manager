import { useProjectStore } from "@/stores/project-store";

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

export function Step5() {
  const { step1, step2, roles, changeDimensions, setStep } = useProjectStore();
  const totalPeople = roles.reduce((sum, r) => sum + r.headcount, 0);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-semibold text-bone-50">
          Review &amp; Create
        </h2>
        <p className="mt-1 text-sm text-bone-200">
          Confirm everything looks right before creating the project.
        </p>
      </div>

      {/* Step 1 summary */}
      <Section title="What's changing" onEdit={() => setStep(1)}>
        <Field label="Project name" value={step1.name} />
        <Field label="Change type" value={CHANGE_TYPE_LABELS[step1.changeType]} />
        <Field label="Description" value={step1.description} />
      </Section>

      {/* Step 2 summary */}
      <Section title="Why" onEdit={() => setStep(2)}>
        <Field label="Strategic rationale" value={step2.strategicRationale} />
        <div className="grid grid-cols-2 gap-4">
          <Field label="Start date" value={step2.timelineStart || "Not set"} />
          <Field label="End date" value={step2.timelineEnd || "Not set"} />
        </div>
      </Section>

      {/* Step 3 summary */}
      <Section title="Who's affected" onEdit={() => setStep(3)}>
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
                <tr
                  key={i}
                  className="border-b border-navy-700/50 last:border-b-0"
                >
                  <td className="px-3 py-2 text-bone-50">{role.title}</td>
                  <td className="px-3 py-2 text-bone-200">{role.department}</td>
                  <td className="px-3 py-2 text-bone-200 capitalize">
                    {role.level}
                  </td>
                  <td className="px-3 py-2 text-right text-bone-200">
                    {role.headcount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      {/* Step 4 summary */}
      <Section title="Current vs Future State" onEdit={() => setStep(4)}>
        <div className="space-y-4">
          {changeDimensions.map((dim, i) => (
            <div
              key={i}
              className="rounded border border-navy-700 bg-navy-800/50 p-4"
            >
              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-bone-200">
                {DIMENSION_LABELS[dim.dimension_type]} changes
              </p>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="mb-1 text-xs text-bone-200/60">Current state</p>
                  <p className="text-sm text-bone-100">
                    {truncate(dim.current_state, 150)}
                  </p>
                </div>
                <div>
                  <p className="mb-1 text-xs text-bone-200/60">Future state</p>
                  <p className="text-sm text-bone-100">
                    {truncate(dim.future_state, 150)}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </Section>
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

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-bone-200/60">{label}</p>
      <p className="mt-0.5 text-sm text-bone-100">{value}</p>
    </div>
  );
}

function truncate(text: string, max: number): string {
  if (text.length <= max) return text;
  return text.slice(0, max) + "...";
}
