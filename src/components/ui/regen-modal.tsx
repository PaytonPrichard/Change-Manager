"use client";

import { Button } from "./button";

export type RegenReason =
  | "too_generic"
  | "incorrect_details"
  | "wrong_tone"
  | "missing_information"
  | "other";

const REASONS: { value: RegenReason; label: string }[] = [
  { value: "too_generic", label: "Too generic" },
  { value: "incorrect_details", label: "Incorrect details" },
  { value: "wrong_tone", label: "Wrong tone" },
  { value: "missing_information", label: "Missing information" },
  { value: "other", label: "Other" },
];

interface Props {
  onSelect: (reason: RegenReason | null) => void;
  onCancel: () => void;
}

export function RegenModal({ onSelect, onCancel }: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70">
      <div className="w-full max-w-sm rounded border border-navy-700 bg-navy-800 p-5 shadow-xl">
        <h3 className="text-sm font-medium text-bone-50">
          Why are you regenerating?
        </h3>
        <p className="mt-1 text-xs text-bone-200">
          This helps us improve AI output quality. Optional.
        </p>

        <div className="mt-4 flex flex-wrap gap-2">
          {REASONS.map((r) => (
            <button
              key={r.value}
              type="button"
              onClick={() => onSelect(r.value)}
              className="rounded border border-navy-700 px-3 py-1.5 text-xs font-medium text-bone-200 transition-colors hover:border-amber-500 hover:text-amber-500"
            >
              {r.label}
            </button>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="secondary" size="sm" onClick={() => onSelect(null)}>
            Skip and regenerate
          </Button>
        </div>
      </div>
    </div>
  );
}
