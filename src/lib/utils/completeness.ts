import type { Step1Data, Step2Data } from "@/stores/project-store";
import type { CreateOrgRole, CreateChangeDimension } from "@/types";

// ---------------------------------------------------------------------------
// Types used by both wizard and overview
// ---------------------------------------------------------------------------

export interface StepStatus {
  complete: boolean;
  missing: string[];
  hasData: boolean;
}

export interface ProjectCompleteness {
  steps: {
    step1: StepStatus;
    step2: StepStatus;
    step3: StepStatus;
    step4: StepStatus;
  };
  overallComplete: boolean;
  analysisReady: boolean;
  completionPercentage: number;
}

export function computeWizardCompleteness(
  step1: Step1Data,
  step2: Step2Data,
  roles: CreateOrgRole[],
  changeDimensions: CreateChangeDimension[]
): ProjectCompleteness {
  // Step 1: name, changeType (always set), description
  const step1Missing: string[] = [];
  if (!step1.name.trim()) step1Missing.push("Project name");
  if (!step1.description.trim()) step1Missing.push("Description");
  const step1HasData = step1.name.trim() !== "" || step1.description.trim() !== "";
  const step1Status: StepStatus = {
    complete: step1Missing.length === 0,
    missing: step1Missing,
    hasData: step1HasData,
  };

  // Step 2: rationale, both dates
  const step2Missing: string[] = [];
  if (!step2.strategicRationale.trim()) step2Missing.push("Strategic rationale");
  if (!step2.timelineStart) step2Missing.push("Timeline start date");
  if (!step2.timelineEnd) step2Missing.push("Timeline end date");
  const step2HasData =
    step2.strategicRationale.trim() !== "" ||
    step2.timelineStart !== "" ||
    step2.timelineEnd !== "";
  const step2Status: StepStatus = {
    complete: step2Missing.length === 0,
    missing: step2Missing,
    hasData: step2HasData,
  };

  // Step 3: at least 1 role
  const step3Missing: string[] = [];
  if (roles.length === 0) step3Missing.push("At least one role");
  const step3HasData = roles.length > 0;
  const step3Status: StepStatus = {
    complete: step3Missing.length === 0,
    missing: step3Missing,
    hasData: step3HasData,
  };

  // Step 4: at least 1 dimension with both current + future state
  const step4Missing: string[] = [];
  const completeDimensions = changeDimensions.filter(
    (d) => (d.current_state ?? "").trim() !== "" && (d.future_state ?? "").trim() !== ""
  );
  if (completeDimensions.length === 0) {
    step4Missing.push("At least one change dimension with current and future state");
  }
  const step4HasData = changeDimensions.length > 0;
  const step4Status: StepStatus = {
    complete: step4Missing.length === 0,
    missing: step4Missing,
    hasData: step4HasData,
  };

  const completedSteps = [step1Status, step2Status, step3Status, step4Status].filter(
    (s) => s.complete
  ).length;
  const completionPercentage = Math.round((completedSteps / 4) * 100);

  return {
    steps: {
      step1: step1Status,
      step2: step2Status,
      step3: step3Status,
      step4: step4Status,
    },
    overallComplete: completedSteps === 4,
    analysisReady: step3Status.complete && step4Status.complete,
    completionPercentage,
  };
}

// ---------------------------------------------------------------------------
// Variant that works with server-fetched project overview data
// ---------------------------------------------------------------------------

export function computeProjectCompleteness(
  project: {
    name: string;
    description: string;
    strategic_rationale: string;
    timeline_start: string | null;
    timeline_end: string | null;
  },
  roles: { title: string }[],
  dimensions: { current_state: string; future_state: string }[]
): ProjectCompleteness {
  return computeWizardCompleteness(
    {
      name: project.name,
      changeType: "mixed",
      description: project.description ?? "",
    },
    {
      strategicRationale: project.strategic_rationale ?? "",
      timelineStart: project.timeline_start ?? "",
      timelineEnd: project.timeline_end ?? "",
    },
    roles.map((r) => ({
      title: r.title,
      department: "",
      level: "middle" as const,
      headcount: 1,
      current_tools: [],
      current_processes: "",
      metadata: {},
    })),
    dimensions.map((d) => ({
      dimension_type: "process" as const,
      current_state: d.current_state ?? "",
      future_state: d.future_state ?? "",
    }))
  );
}
