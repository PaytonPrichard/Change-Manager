"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ExportDropdown } from "@/components/ui/export-dropdown";
import { SaveTemplateModal } from "@/components/project/save-template-modal";
import { useAnalysisProgress } from "@/hooks/use-analysis-progress";
import { useToast } from "@/components/ui/toast";
import { createClient } from "@/lib/supabase/client";
import type { ProjectStatus } from "@/types";

// ---------------------------------------------------------------------------
// Props — all data fetched server-side and passed in
// ---------------------------------------------------------------------------

export interface ProjectOverviewData {
  project: {
    id: string;
    name: string;
    status: ProjectStatus;
    description: string;
    change_type: string;
    strategic_rationale: string;
    timeline_start: string | null;
    timeline_end: string | null;
  };
  roles: {
    id: string;
    title: string;
    department: string;
    level: string;
    headcount: number;
    metadata: Record<string, unknown> | null;
  }[];
  dimensions: {
    dimension_type: string;
    current_state: string;
    future_state: string;
  }[];
  impacts: {
    id: string;
    role_id: string;
    impact_level: string;
    resistance_likelihood: string;
  }[];
  commsCount: number;
}

// ---------------------------------------------------------------------------
// Derived stats
// ---------------------------------------------------------------------------

function deriveStats(data: ProjectOverviewData) {
  const totalRoles = data.roles.length;
  const totalPeople = data.roles.reduce((s, r) => s + r.headcount, 0);

  const highImpact = data.impacts.filter(
    (i) => i.impact_level === "high"
  ).length;
  const highResistance = data.impacts.filter(
    (i) => i.resistance_likelihood === "high"
  ).length;

  // Count from role metadata if impacts haven't been generated yet
  const rolesWithMapping = data.roles.filter(
    (r) => r.metadata && (r.metadata as Record<string, unknown>).impact_level
  );

  return {
    totalRoles,
    totalPeople,
    highImpact:
      highImpact || rolesWithMapping.filter(
        (r) => (r.metadata as Record<string, unknown>).impact_level === "high"
      ).length,
    highResistance:
      highResistance || rolesWithMapping.filter(
        (r) =>
          (r.metadata as Record<string, unknown>).resistance_likelihood === "high"
      ).length,
  };
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function ProjectOverview({ data }: { data: ProjectOverviewData }) {
  const router = useRouter();
  const stats = deriveStats(data);
  const analysisComplete = data.impacts.length > 0;

  const onAnalysisComplete = useCallback(() => {
    router.refresh();
  }, [router]);

  const analysis = useAnalysisProgress(data.project.id, onAnalysisComplete);

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [showTemplateModal, setShowTemplateModal] = useState(false);

  return (
    <div className="space-y-8">
      {/* Template modal */}
      {showTemplateModal && (
        <SaveTemplateModal data={data} onClose={() => setShowTemplateModal(false)} />
      )}

      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight text-bone-50">
              {data.project.name}
            </h1>
            <StatusDropdown
              projectId={data.project.id}
              currentStatus={data.project.status}
            />
          </div>
          <p className="mt-1 text-sm text-bone-200 capitalize">
            {data.project.change_type} change
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ExportDropdown
            options={[
              {
                label: "Export Impact Report (PDF)",
                url: `/api/export/impacts?projectId=${data.project.id}&format=pdf`,
                filename: "impact-report.pdf",
              },
              {
                label: "Export Impact Report (Word)",
                url: `/api/export/impacts?projectId=${data.project.id}&format=docx`,
                filename: "impact-report.docx",
              },
              {
                label: "Export Heat Map (PDF)",
                url: `/api/export/heatmap?projectId=${data.project.id}`,
                filename: "stakeholder-map.pdf",
              },
            ]}
            disabled={!analysisComplete}
            disabledTooltip="Run analysis first"
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setShowTemplateModal(true)}
          >
            Save as Template
          </Button>
        </div>
      </div>

      {/* Stat row */}
      <div className="grid grid-cols-4 gap-4">
        <StatCard label="Total roles" value={stats.totalRoles} />
        <StatCard
          label="People affected"
          value={stats.totalPeople.toLocaleString()}
        />
        <StatCard
          label="High impact"
          value={stats.highImpact}
          highlight={stats.highImpact > 0}
        />
        <StatCard
          label="High resistance"
          value={stats.highResistance}
          highlight={stats.highResistance > 0}
        />
      </div>

      {/* Three-column card grid */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Card 1: Change Analysis */}
        <Card>
          <h3 className="text-sm font-medium text-bone-50">Change Analysis</h3>

          {analysis.isRunning ? (
            <AnalysisProgressDisplay analysis={analysis} />
          ) : analysis.error ? (
            <div className="mt-3 space-y-3">
              <p className="text-sm text-red-500">{analysis.error}</p>
              <Button size="sm" onClick={analysis.startAnalysis}>
                Retry Analysis
              </Button>
            </div>
          ) : analysisComplete ? (
            <AnalysisCompleteDisplay data={data} />
          ) : (
            <div className="mt-3 space-y-3">
              <p className="text-sm text-bone-200">
                Run AI analysis to identify change impacts, map resistance by
                role, and generate persona-level impact assessments.
              </p>
              <Button size="sm" onClick={analysis.startAnalysis}>
                Run Analysis
              </Button>
            </div>
          )}
        </Card>

        {/* Card 2: Persona Impacts */}
        <Card className={!analysisComplete ? "opacity-60" : ""}>
          <h3 className="text-sm font-medium text-bone-50">Persona Impacts</h3>

          {analysisComplete ? (
            <div className="mt-3 space-y-3">
              <p className="text-sm text-bone-200">
                {data.impacts.length}{" "}
                {data.impacts.length === 1 ? "assessment" : "assessments"}{" "}
                generated
              </p>
              <ImpactBreakdown impacts={data.impacts} />
              <Link
                href={`/projects/${data.project.id}/impacts`}
                className="inline-block text-sm font-medium text-amber-500 hover:text-amber-600"
              >
                View all impacts
              </Link>
            </div>
          ) : (
            <p className="mt-3 text-sm text-bone-200/60">
              Run analysis first to generate persona impacts.
            </p>
          )}
        </Card>

        {/* Card 3: Communications */}
        <Card>
          <h3 className="text-sm font-medium text-bone-50">Communications</h3>
          <div className="mt-3 space-y-3">
            <p className="text-sm text-bone-200">
              {data.commsCount}{" "}
              {data.commsCount === 1 ? "communication" : "communications"}{" "}
              generated
            </p>
            <Link
              href={`/projects/${data.project.id}/comms`}
              className="inline-block text-sm font-medium text-amber-500 hover:text-amber-600"
            >
              {data.commsCount > 0
                ? "View communications"
                : "Generate communication"}
            </Link>
          </div>
        </Card>
      </div>

      {/* Project details expandable */}
      <div className="rounded border border-navy-700 bg-navy-800">
        <button
          type="button"
          onClick={() => setDetailsOpen(!detailsOpen)}
          className="flex w-full items-center justify-between px-5 py-4 text-left"
        >
          <span className="text-sm font-medium text-bone-50">
            Project Details
          </span>
          <ChevronIcon
            className={`h-4 w-4 text-bone-200 transition-transform ${
              detailsOpen ? "rotate-180" : ""
            }`}
          />
        </button>

        {detailsOpen && (
          <div className="space-y-6 border-t border-navy-700 px-5 py-5">
            {/* Description */}
            <DetailField label="Description" value={data.project.description} />

            {/* Rationale */}
            <DetailField
              label="Strategic rationale"
              value={data.project.strategic_rationale}
            />

            {/* Timeline */}
            <div className="grid grid-cols-2 gap-4">
              <DetailField
                label="Start date"
                value={data.project.timeline_start || "Not set"}
              />
              <DetailField
                label="End date"
                value={data.project.timeline_end || "Not set"}
              />
            </div>

            {/* Roles table */}
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-bone-200">
                Roles ({data.roles.length})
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
                    {data.roles.map((role) => (
                      <tr
                        key={role.id}
                        className="border-b border-navy-700/50 last:border-b-0"
                      >
                        <td className="px-3 py-2 text-bone-50">
                          {role.title}
                        </td>
                        <td className="px-3 py-2 text-bone-200">
                          {role.department}
                        </td>
                        <td className="px-3 py-2 capitalize text-bone-200">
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
            </div>

            {/* Change dimensions */}
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-bone-200">
                Change Dimensions ({data.dimensions.length})
              </p>
              <div className="space-y-3">
                {data.dimensions.map((dim, i) => (
                  <div
                    key={i}
                    className="rounded border border-navy-700 bg-navy-800/50 p-3"
                  >
                    <p className="mb-2 text-xs font-medium capitalize text-bone-200">
                      {dim.dimension_type}
                    </p>
                    <div className="grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="text-xs text-bone-200/60">Current</p>
                        <p className="mt-0.5 text-bone-100 line-clamp-3">
                          {dim.current_state}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs text-bone-200/60">Future</p>
                        <p className="mt-0.5 text-bone-100 line-clamp-3">
                          {dim.future_state}
                        </p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Edit link (disabled) */}
            <div>
              <span
                className="cursor-not-allowed text-sm text-bone-200/40"
                title="Coming soon"
              >
                Edit Project (coming soon)
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function StatusDropdown({
  projectId,
  currentStatus,
}: {
  projectId: string;
  currentStatus: ProjectStatus;
}) {
  const { showToast } = useToast();
  const router = useRouter();

  const styles: Record<ProjectStatus, string> = {
    draft: "bg-navy-700 text-bone-200",
    active: "bg-amber-500/15 text-amber-500",
    complete: "bg-green-500/15 text-green-500",
  };

  async function handleChange(newStatus: ProjectStatus) {
    if (newStatus === currentStatus) return;
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("projects")
        .update({ status: newStatus })
        .eq("id", projectId);
      if (error) throw error;
      showToast(`Status changed to ${newStatus}.`);
      router.refresh();
    } catch {
      showToast("Failed to update status.", "error");
    }
  }

  return (
    <select
      value={currentStatus}
      onChange={(e) => handleChange(e.target.value as ProjectStatus)}
      className={`cursor-pointer rounded border-none px-2 py-0.5 text-xs font-medium capitalize focus:outline-none focus:ring-1 focus:ring-amber-500 ${styles[currentStatus]}`}
    >
      <option value="draft" className="bg-navy-800">Draft</option>
      <option value="active" className="bg-navy-800">Active</option>
      <option value="complete" className="bg-navy-800">Complete</option>
    </select>
  );
}

function StatCard({
  label,
  value,
  highlight,
}: {
  label: string;
  value: string | number;
  highlight?: boolean;
}) {
  return (
    <div className="rounded border border-navy-700 bg-navy-800 px-4 py-3">
      <p className="text-xs text-bone-200">{label}</p>
      <p
        className={`mt-1 text-xl font-semibold ${
          highlight ? "text-amber-500" : "text-bone-50"
        }`}
      >
        {value}
      </p>
    </div>
  );
}

const STEP_LABELS: Record<string, string> = {
  analyzing_change: "Analyzing change impacts",
  mapping_roles: "Mapping roles to impacts",
  generating_impacts: "Generating persona impacts",
};

function AnalysisProgressDisplay({
  analysis,
}: {
  analysis: ReturnType<typeof useAnalysisProgress>;
}) {
  const stepLabel = analysis.currentStep
    ? STEP_LABELS[analysis.currentStep] ?? analysis.currentStep
    : "Starting...";

  return (
    <div className="mt-3 space-y-3">
      {/* Spinner + label */}
      <div className="flex items-center gap-2">
        <div className="h-4 w-4 animate-spin rounded-full border-2 border-amber-500 border-t-transparent" />
        <p className="text-sm text-bone-100">{stepLabel}</p>
      </div>

      {/* Role progress */}
      {analysis.currentStep === "generating_impacts" &&
        analysis.currentRole && (
          <p className="text-xs text-bone-200">
            {analysis.currentRole} ({analysis.progress})
          </p>
        )}

      {/* Completed steps */}
      {analysis.completedSteps.map((step) => (
        <div key={step} className="flex items-center gap-2 text-xs text-green-500">
          <CheckIcon className="h-3 w-3" />
          {STEP_LABELS[step] ?? step}
        </div>
      ))}

      {/* Cancel */}
      <Button variant="ghost" size="sm" onClick={analysis.cancel}>
        Cancel
      </Button>
    </div>
  );
}

function AnalysisCompleteDisplay({ data }: { data: ProjectOverviewData }) {
  // Derive counts from role metadata (analysis data is stored there)
  const rolesWithMeta = data.roles.filter(
    (r) => r.metadata && (r.metadata as Record<string, unknown>).impact_level
  );

  return (
    <div className="mt-3 space-y-2">
      <div className="flex items-center gap-2 text-xs text-green-500">
        <CheckIcon className="h-3 w-3" />
        Analysis complete
      </div>
      <p className="text-sm text-bone-200">
        {rolesWithMeta.length} roles mapped. {data.impacts.length} impact{" "}
        {data.impacts.length === 1 ? "assessment" : "assessments"} generated.
      </p>
      <Link
        href={`/projects/${data.project.id}/impacts`}
        className="inline-block text-sm font-medium text-amber-500 hover:text-amber-600"
      >
        View full analysis
      </Link>
    </div>
  );
}

function ImpactBreakdown({
  impacts,
}: {
  impacts: ProjectOverviewData["impacts"];
}) {
  const high = impacts.filter((i) => i.impact_level === "high").length;
  const medium = impacts.filter((i) => i.impact_level === "medium").length;
  const low = impacts.filter((i) => i.impact_level === "low").length;

  return (
    <div className="flex gap-3 text-xs">
      {high > 0 && (
        <span className="rounded bg-red-500/15 px-2 py-0.5 text-red-500">
          {high} high
        </span>
      )}
      {medium > 0 && (
        <span className="rounded bg-amber-500/15 px-2 py-0.5 text-amber-500">
          {medium} medium
        </span>
      )}
      {low > 0 && (
        <span className="rounded bg-green-500/15 px-2 py-0.5 text-green-500">
          {low} low
        </span>
      )}
    </div>
  );
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wider text-bone-200">
        {label}
      </p>
      <p className="mt-1 text-sm text-bone-100 whitespace-pre-line">{value}</p>
    </div>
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

function ChevronIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M4 6l4 4 4-4" />
    </svg>
  );
}
