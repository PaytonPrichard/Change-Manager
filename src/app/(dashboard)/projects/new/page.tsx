"use client";

import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { WizardProgress } from "@/components/project/wizard-progress";
import { Step1 } from "@/components/project/step-1";
import { Step2 } from "@/components/project/step-2";
import { Step3 } from "@/components/project/step-3";
import { Step4 } from "@/components/project/step-4";
import { Step5 } from "@/components/project/step-5";
import { useProjectStore } from "@/stores/project-store";
import { computeWizardCompleteness } from "@/lib/utils/completeness";
import { useAutoSave } from "@/hooks/use-auto-save";

export default function NewProjectPage() {
  const router = useRouter();
  const {
    currentStep,
    setStep,
    step1,
    step2,
    roles,
    changeDimensions,
    templateId,
    resetWizard,
  } = useProjectStore();

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { status: autoSaveStatus, clearAutoSave } = useAutoSave();

  const completeness = useMemo(
    () => computeWizardCompleteness(step1, step2, roles, changeDimensions),
    [step1, step2, roles, changeDimensions]
  );

  const canAdvance = currentStep === 1
    ? step1.name.trim() !== ""
    : currentStep < 5;

  function handleNext() {
    if (canAdvance && currentStep < 5) {
      setStep(currentStep + 1);
    }
  }

  function handleBack() {
    if (currentStep > 1) {
      setStep(currentStep - 1);
    }
  }

  async function handleSave(status: "draft" | "active") {
    clearAutoSave();
    setSaving(true);
    setError(null);

    try {
      const store = useProjectStore.getState();

      const payload = {
        project: {
          name: step1.name,
          description: step1.description,
          change_type: step1.changeType,
          strategic_rationale: step2.strategicRationale,
          timeline_start: step2.timelineStart,
          timeline_end: step2.timelineEnd,
          status,
        },
        roles,
        changeDimensions,
      };

      let res: Response;

      if (store.editProjectId) {
        // Already has an ID from auto-save — update
        res = await fetch("/api/projects", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ projectId: store.editProjectId, ...payload }),
        });
      } else {
        // New project — insert
        res = await fetch("/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
      }

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? `Save failed (${res.status})`);
      }

      const { id } = await res.json();

      if (templateId) {
        fetch(`/api/templates/increment?id=${templateId}`, { method: "POST" }).catch(() => {});
      }

      resetWizard();
      router.push(`/projects/${id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  const isReviewStep = currentStep === 5;

  const stepStatuses = {
    step1: completeness.steps.step1,
    step2: completeness.steps.step2,
    step3: completeness.steps.step3,
    step4: completeness.steps.step4,
  };

  return (
    <div className="mx-auto max-w-2xl">
      {/* Progress + auto-save indicator */}
      <div className="flex items-center justify-between">
        <div className="flex-1">
          <WizardProgress currentStep={currentStep} stepStatuses={stepStatuses} />
        </div>
        <AutoSaveIndicator state={autoSaveStatus.state} message={autoSaveStatus.message} />
      </div>

      <ErrorBoundary key={currentStep}>
        {currentStep === 1 && <Step1 />}
        {currentStep === 2 && <Step2 />}
        {currentStep === 3 && <Step3 />}
        {currentStep === 4 && <Step4 />}
        {currentStep === 5 && (
          <Step5 onSave={handleSave} saving={saving} />
        )}
      </ErrorBoundary>

      {error && (
        <div className="mt-6 rounded border border-red-500/30 bg-red-500/5 px-4 py-3 text-sm text-red-500">
          {error}
        </div>
      )}

      {!isReviewStep && (
        <div className="mt-10 flex items-center justify-between border-t border-navy-700 pt-6">
          <Button
            variant="ghost"
            onClick={handleBack}
            disabled={currentStep === 1}
          >
            Back
          </Button>
          <Button onClick={handleNext} disabled={!canAdvance}>
            Next
          </Button>
        </div>
      )}

      {isReviewStep && (
        <div className="mt-6">
          <Button variant="ghost" onClick={handleBack} disabled={saving}>
            Back
          </Button>
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Auto-save status indicator
// ---------------------------------------------------------------------------

function AutoSaveIndicator({
  state,
  message,
}: {
  state: string;
  message: string | null;
}) {
  if (state === "idle") return null;

  const styles: Record<string, string> = {
    dirty: "text-bone-200/40",
    saving: "text-amber-500/60",
    saved: "text-green-500",
    error: "text-red-500/80",
  };

  return (
    <span className={`shrink-0 text-xs ${styles[state] ?? "text-bone-200/40"}`}>
      {state === "saving" && "Saving..."}
      {state === "saved" && "Draft saved"}
      {state === "dirty" && "Unsaved changes"}
      {state === "error" && (message ?? "Auto-save failed")}
    </span>
  );
}
