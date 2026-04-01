const steps = [
  { number: 1, label: "What's changing" },
  { number: 2, label: "Why" },
  { number: 3, label: "Who's affected" },
  { number: 4, label: "Current vs Future" },
  { number: 5, label: "Review" },
];

interface WizardProgressProps {
  currentStep: number;
}

export function WizardProgress({ currentStep }: WizardProgressProps) {
  return (
    <nav className="mb-10">
      <ol className="flex items-center gap-2">
        {steps.map((step, index) => {
          const isCompleted = step.number < currentStep;
          const isCurrent = step.number === currentStep;
          const isLast = index === steps.length - 1;

          return (
            <li key={step.number} className="flex items-center gap-2">
              <div className="flex items-center gap-2.5">
                {/* Step circle */}
                <div
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-medium ${
                    isCompleted
                      ? "bg-green-500 text-navy-950"
                      : isCurrent
                        ? "bg-amber-500 text-navy-950"
                        : "bg-navy-700 text-bone-200"
                  }`}
                >
                  {isCompleted ? (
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
                      : isCompleted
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
                    isCompleted ? "bg-green-500" : "bg-navy-700"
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
