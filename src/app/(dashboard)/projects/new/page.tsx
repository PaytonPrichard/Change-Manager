"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { WizardProgress } from "@/components/project/wizard-progress";
import { Step1 } from "@/components/project/step-1";
import { Step2, isStep2Valid } from "@/components/project/step-2";
import { Step3 } from "@/components/project/step-3";
import { Step4 } from "@/components/project/step-4";
import { Step5 } from "@/components/project/step-5";
import { useProjectStore } from "@/stores/project-store";
import type { CreateChangeDimension, CreateOrgRole } from "@/types";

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

  const canAdvance = getCanAdvance(
    currentStep,
    step1,
    step2,
    roles,
    changeDimensions
  );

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

  async function handleCreate() {
    setSaving(true);
    setError(null);

    try {
      const payload = {
        project: {
          name: step1.name,
          description: step1.description,
          change_type: step1.changeType,
          strategic_rationale: step2.strategicRationale,
          timeline_start: step2.timelineStart,
          timeline_end: step2.timelineEnd,
        },
        roles,
        changeDimensions,
      };

      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? `Save failed (${res.status})`);
      }

      const { id } = await res.json();

      // Increment template use_count if created from a template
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

  return (
    <div className="mx-auto max-w-2xl">
      <WizardProgress currentStep={currentStep} />

      {currentStep === 1 && <Step1 />}
      {currentStep === 2 && <Step2 />}
      {currentStep === 3 && <Step3 />}
      {currentStep === 4 && <Step4 />}
      {currentStep === 5 && <Step5 />}

      {/* Error message */}
      {error && (
        <div className="mt-6 rounded border border-red-500/30 bg-red-500/5 px-4 py-3 text-sm text-red-500">
          {error}
        </div>
      )}

      {/* Navigation */}
      <div className="mt-10 flex items-center justify-between border-t border-navy-700 pt-6">
        <Button
          variant="ghost"
          onClick={handleBack}
          disabled={currentStep === 1 || saving}
        >
          Back
        </Button>

        {isReviewStep ? (
          <Button onClick={handleCreate} disabled={saving}>
            {saving ? "Creating..." : "Create Project"}
          </Button>
        ) : (
          <Button onClick={handleNext} disabled={!canAdvance}>
            Next
          </Button>
        )}
      </div>
    </div>
  );
}

function getCanAdvance(
  step: number,
  step1: { name: string; description: string },
  step2: {
    strategicRationale: string;
    timelineStart: string;
    timelineEnd: string;
  },
  roles: CreateOrgRole[],
  changeDimensions: CreateChangeDimension[]
): boolean {
  switch (step) {
    case 1:
      return step1.name.trim() !== "" && step1.description.trim() !== "";
    case 2:
      return isStep2Valid(
        step2.strategicRationale,
        step2.timelineStart,
        step2.timelineEnd
      );
    case 3:
      return (
        roles.length > 0 &&
        roles.every(
          (r) => r.title.trim() !== "" && r.department.trim() !== ""
        )
      );
    case 4:
      return (
        changeDimensions.length > 0 &&
        changeDimensions.every(
          (d) => d.current_state.trim() !== "" && d.future_state.trim() !== ""
        )
      );
    case 5:
      return false; // Handled by Create Project button
    default:
      return true;
  }
}
