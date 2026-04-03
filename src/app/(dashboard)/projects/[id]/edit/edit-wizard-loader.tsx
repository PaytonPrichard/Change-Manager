"use client";

import { useEffect, useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ErrorBoundary } from "@/components/ui/error-boundary";
import { WizardProgress } from "@/components/project/wizard-progress";
import { Step1 } from "@/components/project/step-1";
import { Step2 } from "@/components/project/step-2";
import { Step3 } from "@/components/project/step-3";
import { Step4 } from "@/components/project/step-4";
import { Step5 } from "@/components/project/step-5";
import { useProjectStore, type LoadForEditParams } from "@/stores/project-store";
import { computeWizardCompleteness } from "@/lib/utils/completeness";
import type { ChangeType, OrgLevel, DimensionType, CreateOrgRole, CreateChangeDimension } from "@/types";

interface Props {
  projectId: string;
  projectData: {
    name: string;
    changeType: ChangeType;
    description: string;
    strategicRationale: string;
    timelineStart: string;
    timelineEnd: string;
  };
  roles: CreateOrgRole[];
  dimensions: CreateChangeDimension[];
  hasExistingAnalysis: boolean;
}

export function EditWizardLoader({
  projectId,
  projectData,
  roles,
  dimensions,
  hasExistingAnalysis,
}: Props) {
  const router = useRouter();
  const store = useProjectStore();
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load data into store on mount
  useEffect(() => {
    store.loadForEdit({
      projectId,
      step1: {
        name: projectData.name,
        changeType: projectData.changeType,
        description: projectData.description,
      },
      step2: {
        strategicRationale: projectData.strategicRationale,
        timelineStart: projectData.timelineStart,
        timelineEnd: projectData.timelineEnd,
      },
      roles,
      changeDimensions: dimensions,
      hasExistingAnalysis,
    });
    setLoaded(true);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const {
    currentStep,
    setStep,
    step1,
    step2,
    roles: storeRoles,
    changeDimensions,
    editProjectId,
    hasExistingAnalysis: storeHasAnalysis,
  } = useProjectStore();

  const completeness = useMemo(
    () => computeWizardCompleteness(step1, step2, storeRoles, changeDimensions),
    [step1, step2, storeRoles, changeDimensions]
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
    setSaving(true);
    setError(null);

    try {
      const payload = {
        projectId: editProjectId,
        project: {
          name: step1.name,
          description: step1.description,
          change_type: step1.changeType,
          strategic_rationale: step2.strategicRationale,
          timeline_start: step2.timelineStart,
          timeline_end: step2.timelineEnd,
          status,
        },
        roles: storeRoles,
        changeDimensions,
      };

      const res = await fetch("/api/projects", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? `Save failed (${res.status})`);
      }

      store.resetWizard();
      router.push(`/projects/${editProjectId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setSaving(false);
    }
  }

  if (!loaded) return null;

  const isReviewStep = currentStep === 5;

  const stepStatuses = {
    step1: completeness.steps.step1,
    step2: completeness.steps.step2,
    step3: completeness.steps.step3,
    step4: completeness.steps.step4,
  };

  return (
    <div className="mx-auto max-w-2xl">
      {/* Analysis warning banner */}
      {storeHasAnalysis && (
        <div className="mb-6 rounded border border-amber-500/30 bg-amber-500/5 px-4 py-3">
          <p className="text-sm text-amber-500">
            Changing project details will make existing analysis outdated.
            You&apos;ll need to re-run analysis after saving.
          </p>
        </div>
      )}

      <WizardProgress currentStep={currentStep} stepStatuses={stepStatuses} />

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
