import type { StepStatus } from "@/lib/utils/completeness";

const steps = [
  { number: 1, label: "What's changing", key: "step1" as const },
  { number: 2, label: "Why", key: "step2" as const },
  { number: 3, label: "Who's affected", key: "step3" as const },
  { number: 4, label: "Current vs Future", key: "step4" as const },
  { number: 5, label: "Review", key: null },
];

interface WizardProgressProps {
  currentStep: number;
  stepStatuses?: Record<string, StepStatus>;
}

export function WizardProgress({ currentStep, stepStatuses }: WizardProgressProps) {
  return (
    <nav className="mb-10">
      <ol className="flex items-center gap-2">
        {steps.map((step, index) => {
          const isCurrent = step.number === currentStep;
          const isLast = index === steps.length - 1;

          // Determine step state from completeness data
          let state: "complete" | "partial" | "empty" = "empty";
          if (step.key && stepStatuses?.[step.key]) {
            const status = stepStatuses[step.key];
            if (status.complete) state = "complete";
            else if (status.hasData) state = "partial";
          }
          // Step 5 (review) is always "empty" state visually
          if (step.number === 5) state = "empty";

          return (
            <li key={step.number} className="flex items-center gap-2">
              <div className="flex items-center gap-2.5">
                {/* Step circle */}
                <div
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-medium transition-colors ${
                    isCurrent ? "ring-2 ring-amber-500 ring-offset-2 ring-offset-navy-900 " : ""
                  }${
                    state === "complete"
                      ? "bg-green-500 text-navy-950"
                      : state === "partial"
                        ? "border-2 border-amber-500 bg-transparent text-amber-500"
                        : "bg-navy-700 text-bone-200"
                  }`}
                >
                  {state === "complete" ? (
                    <CheckIcon className="h-3.5 w-3.5" />
                  ) : (
                    step.number
                  )}
                </div>

                {/* Label */}
                <span
                  className={`hidden text-sm sm:inline ${
                    isCurrent
                      ? "font-medium text-bone-50"
                      : state === "complete"
                        ? "text-bone-200"
                        : state === "partial"
                          ? "text-bone-200"
                          : "text-bone-200/50"
                  }`}
                >
                  {step.label}
                </span>
              </div>

              {/* Connector line */}
              {!isLast && (
                <div
                  className={`h-px w-6 lg:w-10 ${
                    state === "complete" ? "bg-green-500" : "bg-navy-700"
                  }`}
                />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M3 8.5 6.5 12 13 4" />
    </svg>
  );
}
