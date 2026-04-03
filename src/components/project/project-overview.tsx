"use client";

import { useState, useCallback, useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ExportDropdown } from "@/components/ui/export-dropdown";
import { SaveTemplateModal } from "@/components/project/save-template-modal";
import { OrgImpactMap } from "@/components/project/org-impact-map";
import { TransformationTimeline } from "@/components/project/transformation-timeline";
import { RecentActivity, type ActivityItem } from "@/components/project/recent-activity";
import { QuickActions } from "@/components/project/quick-actions";
import { useAnalysisProgress } from "@/hooks/use-analysis-progress";
import { useToast } from "@/components/ui/toast";
import { createClient } from "@/lib/supabase/client";
import { computeProjectCompleteness } from "@/lib/utils/completeness";
import { computeKPIs } from "@/lib/utils/kpi-calculator";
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
  commsAudiences?: string[];
  timelinePhases?: { phase: string; date_range: string; what_happens: string }[];
  activities?: { type: string; description: string; timestamp: string; href?: string }[];
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function ProjectOverview({ data }: { data: ProjectOverviewData }) {
  const router = useRouter();
  const { showToast } = useToast();
  const analysisComplete = data.impacts.length > 0;

  const onAnalysisComplete = useCallback(() => {
    router.refresh();
  }, [router]);

  const analysis = useAnalysisProgress(data.project.id, onAnalysisComplete);

  const [detailsOpen, setDetailsOpen] = useState(false);
  const [showTemplateModal, setShowTemplateModal] = useState(false);
  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState(data.project.name);

  const completeness = useMemo(
    () => computeProjectCompleteness(data.project, data.roles, data.dimensions),
    [data.project, data.roles, data.dimensions]
  );

  const kpis = useMemo(
    () =>
      computeKPIs(
        data.roles,
        data.impacts,
        data.commsCount,
        data.project.timeline_start,
        data.project.timeline_end
      ),
    [data.roles, data.impacts, data.commsCount, data.project.timeline_start, data.project.timeline_end]
  );

  async function saveName() {
    setEditingName(false);
    if (nameValue.trim() === data.project.name) return;
    try {
      const supabase = createClient();
      await supabase.from("projects").update({ name: nameValue.trim() }).eq("id", data.project.id);
      showToast("Project name updated.");
      router.refresh();
    } catch {
      showToast("Failed to update name.", "error");
      setNameValue(data.project.name);
    }
  }

  async function handleStatusChange(newStatus: ProjectStatus) {
    if (newStatus === data.project.status) return;
    try {
      const supabase = createClient();
      await supabase.from("projects").update({ status: newStatus }).eq("id", data.project.id);
      showToast(`Status changed to ${newStatus}.`);
      router.refresh();
    } catch {
      showToast("Failed to update status.", "error");
    }
  }

  return (
    <div className="space-y-6">
      {showTemplateModal && (
        <SaveTemplateModal data={data} onClose={() => setShowTemplateModal(false)} />
      )}

      {/* Completeness banner */}
      {!completeness.overallComplete && (
        <CompletenessBanner completeness={completeness} projectId={data.project.id} />
      )}

      {/* TOP BAR */}
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-3">
            {editingName ? (
              <input
                value={nameValue}
                onChange={(e) => setNameValue(e.target.value)}
                onBlur={saveName}
                onKeyDown={(e) => {
                  if (e.key === "Enter") saveName();
                  if (e.key === "Escape") { setEditingName(false); setNameValue(data.project.name); }
                }}
                autoFocus
                className="border-b-2 border-amber-500 bg-transparent text-2xl font-semibold tracking-tight text-bone-50 outline-none"
              />
            ) : (
              <h1
                onClick={() => setEditingName(true)}
                className="cursor-text text-2xl font-semibold tracking-tight text-bone-50"
                title="Click to edit"
              >
                {data.project.name}
              </h1>
            )}
            <StatusDropdown currentStatus={data.project.status} onChange={handleStatusChange} />
          </div>

          {data.project.timeline_start && data.project.timeline_end && (
            <div className="mt-3">
              <TimelineBar
                start={data.project.timeline_start}
                end={data.project.timeline_end}
                status={kpis.timelineStatus}
              />
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <ExportDropdown
            options={[
              { label: "Impact Report (PDF)", url: `/api/export/impacts?projectId=${data.project.id}&format=pdf`, filename: "impact-report.pdf" },
              { label: "Impact Report (Word)", url: `/api/export/impacts?projectId=${data.project.id}&format=docx`, filename: "impact-report.docx" },
              { label: "Heat Map (PDF)", url: `/api/export/heatmap?projectId=${data.project.id}`, filename: "stakeholder-map.pdf" },
            ]}
            disabled={!analysisComplete}
            disabledTooltip="Run analysis first"
          />
          <Button variant="secondary" size="sm" onClick={() => setShowTemplateModal(true)}>
            Save as Template
          </Button>
          <Button
            size="sm"
            onClick={analysis.startAnalysis}
            disabled={(!completeness.analysisReady && !analysisComplete) || analysis.isRunning}
            title={!completeness.analysisReady && !analysisComplete ? "Add roles and dimensions first" : undefined}
          >
            {analysis.isRunning ? "Running..." : analysisComplete ? "Re-run Analysis" : "Run Analysis"}
          </Button>
        </div>
      </div>

      {/* Analysis progress */}
      {analysis.isRunning && <AnalysisProgressBar analysis={analysis} />}
      {analysis.error && <p className="text-sm text-red-500">{analysis.error}</p>}

      {/* KPI ROW */}
      <div className="grid grid-cols-4 gap-4">
        <KpiCard label="People impacted" value={kpis.totalHeadcount.toLocaleString()} />
        <KpiCard
          label="Readiness score"
          value={`${kpis.readinessScore}%`}
          color={kpis.readinessScore >= 70 ? "green" : kpis.readinessScore >= 40 ? "amber" : "red"}
          progress={kpis.readinessScore}
        />
        <KpiCard
          label="High risk roles"
          value={String(kpis.highRiskCount)}
          color={kpis.highRiskCount > 0 ? "red" : "green"}
          href={kpis.highRiskCount > 0 ? `/projects/${data.project.id}/impacts` : undefined}
        />
        <KpiCard
          label="Comms coverage"
          value={`${kpis.commsCoverage.covered} / ${kpis.commsCoverage.total}`}
          subtitle={`${kpis.commsCoverage.percentage}%`}
        />
      </div>

      {/* TWO-COLUMN LAYOUT */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Left column (3/5): Impact map + status cards */}
        <div className="space-y-6 lg:col-span-3">
          <div>
            <h3 className="mb-3 text-sm font-medium text-bone-50">Organization Impact Map</h3>
            <OrgImpactMap projectId={data.project.id} roles={data.roles} impacts={data.impacts} />
          </div>

          {/* Status cards row */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card>
              <h3 className="text-sm font-medium text-bone-50">Analysis</h3>
              {analysisComplete ? (
                <div className="mt-2 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs text-green-500">
                    <CheckIcon className="h-3 w-3" /> Complete
                  </div>
                  <p className="text-xs text-bone-200">{data.impacts.length} assessments</p>
                  <Link href={`/projects/${data.project.id}/impacts`} className="text-xs font-medium text-amber-500 hover:text-amber-600">
                    View impacts
                  </Link>
                </div>
              ) : (
                <p className="mt-2 text-xs text-bone-200/50">Not run yet</p>
              )}
            </Card>

            <Card className={!analysisComplete ? "opacity-60" : ""}>
              <h3 className="text-sm font-medium text-bone-50">Impacts</h3>
              {analysisComplete ? (
                <div className="mt-2 space-y-1.5">
                  <ImpactBreakdown impacts={data.impacts} />
                  <Link href={`/projects/${data.project.id}/impacts`} className="text-xs font-medium text-amber-500 hover:text-amber-600">
                    View all
                  </Link>
                </div>
              ) : (
                <p className="mt-2 text-xs text-bone-200/50">Run analysis first</p>
              )}
            </Card>

            <Card>
              <h3 className="text-sm font-medium text-bone-50">Comms</h3>
              <div className="mt-2 space-y-1.5">
                <p className="text-xs text-bone-200">{data.commsCount} generated</p>
                <Link href={`/projects/${data.project.id}/comms`} className="text-xs font-medium text-amber-500 hover:text-amber-600">
                  {data.commsCount > 0 ? "View" : "Generate"}
                </Link>
              </div>
            </Card>
          </div>
        </div>

        {/* Right column (2/5): Timeline + Activity + Quick Actions */}
        <div className="space-y-4 lg:col-span-2">
          <TransformationTimeline phases={data.timelinePhases ?? []} />
          <RecentActivity
            projectId={data.project.id}
            activities={(data.activities ?? []) as ActivityItem[]}
          />
          <QuickActions
            projectId={data.project.id}
            roles={data.roles.map((r) => ({ id: r.id, title: r.title }))}
            commsAudiences={data.commsAudiences ?? []}
            analysisComplete={analysisComplete}
            onRerunAnalysis={analysis.startAnalysis}
            analysisRunning={analysis.isRunning}
          />
        </div>
      </div>

      {/* PROJECT DETAILS */}
      <div className="rounded border border-navy-700 bg-navy-800">
        <button type="button" onClick={() => setDetailsOpen(!detailsOpen)} className="flex w-full items-center justify-between px-5 py-4 text-left">
          <span className="text-sm font-medium text-bone-50">Project Details</span>
          <ChevronIcon className={`h-4 w-4 text-bone-200 transition-transform ${detailsOpen ? "rotate-180" : ""}`} />
        </button>
        {detailsOpen && (
          <div className="space-y-6 border-t border-navy-700 px-5 py-5">
            <DetailField label="Description" value={data.project.description} />
            <DetailField label="Strategic rationale" value={data.project.strategic_rationale} />
            <div className="grid grid-cols-2 gap-4">
              <DetailField label="Start date" value={data.project.timeline_start || "Not set"} />
              <DetailField label="End date" value={data.project.timeline_end || "Not set"} />
            </div>
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wider text-bone-200">Roles ({data.roles.length})</p>
              {data.roles.length > 0 ? (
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
                        <tr key={role.id} className="border-b border-navy-700/50 last:border-b-0">
                          <td className="px-3 py-2 text-bone-50">{role.title}</td>
                          <td className="px-3 py-2 text-bone-200">{role.department}</td>
                          <td className="px-3 py-2 capitalize text-bone-200">{role.level}</td>
                          <td className="px-3 py-2 text-right text-bone-200">{role.headcount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <p className="text-sm text-bone-200/50">No roles added yet.</p>
              )}
            </div>
            <Link href={`/projects/${data.project.id}/edit`} className="text-sm font-medium text-amber-500 hover:text-amber-600">
              Edit in wizard
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function CompletenessBanner({ completeness, projectId }: { completeness: ReturnType<typeof computeProjectCompleteness>; projectId: string }) {
  const [open, setOpen] = useState(false);
  const completed = Object.values(completeness.steps).filter((s) => s.complete).length;
  return (
    <div className="rounded border border-amber-500/30 bg-amber-500/5 px-5 py-3">
      <div className="flex items-center justify-between">
        <p className="text-sm text-bone-100">
          <span className="font-medium">{completed}/4 steps complete.</span>
          {!completeness.analysisReady && <span className="ml-1 text-bone-200/70">Add roles and dimensions to enable analysis.</span>}
        </p>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setOpen(!open)} className="text-xs text-amber-500 hover:text-amber-600">{open ? "Hide" : "Details"}</button>
          <Link href={`/projects/${projectId}/edit`} className="rounded bg-amber-500 px-3 py-1 text-xs font-medium text-navy-950 hover:bg-amber-600">Complete setup</Link>
        </div>
      </div>
      {open && (
        <div className="mt-3 space-y-1 border-t border-amber-500/20 pt-3">
          {(Object.entries(completeness.steps) as [string, { complete: boolean; missing: string[] }][]).map(([key, status]) => {
            const labels: Record<string, string> = { step1: "What's changing", step2: "Why", step3: "Who's affected", step4: "Current vs Future" };
            return (
              <div key={key} className="flex items-center gap-2 text-xs">
                <span className={status.complete ? "text-green-500" : "text-bone-200/50"}>{status.complete ? "✓" : "○"}</span>
                <span className={status.complete ? "text-bone-100" : "text-bone-200/60"}>
                  {labels[key]}{status.missing.length > 0 ? ` — ${status.missing.join(", ")}` : ""}
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function StatusDropdown({ currentStatus, onChange }: { currentStatus: ProjectStatus; onChange: (s: ProjectStatus) => void }) {
  const styles: Record<ProjectStatus, string> = { draft: "bg-navy-700 text-bone-200", active: "bg-amber-500/15 text-amber-500", complete: "bg-green-500/15 text-green-500" };
  return (
    <select value={currentStatus} onChange={(e) => onChange(e.target.value as ProjectStatus)} className={`cursor-pointer rounded border-none px-2 py-0.5 text-xs font-medium capitalize focus:outline-none focus:ring-1 focus:ring-amber-500 ${styles[currentStatus]}`}>
      <option value="draft" className="bg-navy-800">Draft</option>
      <option value="active" className="bg-navy-800">Active</option>
      <option value="complete" className="bg-navy-800">Complete</option>
    </select>
  );
}

function TimelineBar({ start, end, status }: { start: string; end: string; status: { daysRemaining: number | null; isOverdue: boolean; progressPercentage: number } }) {
  const startLabel = new Date(start).toLocaleDateString("en-US", { month: "short", year: "numeric" });
  const endLabel = new Date(end).toLocaleDateString("en-US", { month: "short", year: "numeric" });
  return (
    <div>
      <div className="flex items-center justify-between text-xs text-bone-200/60">
        <span>{startLabel}</span>
        {status.daysRemaining !== null && (
          <span className={status.isOverdue ? "font-medium text-red-500" : "text-bone-200"}>
            {status.isOverdue ? `${Math.abs(status.daysRemaining)} days overdue` : `${status.daysRemaining} days remaining`}
          </span>
        )}
        <span>{endLabel}</span>
      </div>
      <div className="mt-1 h-1.5 rounded-full bg-navy-700">
        <div className={`h-full rounded-full transition-all ${status.isOverdue ? "bg-red-500" : "bg-amber-500"}`} style={{ width: `${status.progressPercentage}%` }} />
      </div>
    </div>
  );
}

function KpiCard({ label, value, subtitle, color, progress, href }: { label: string; value: string; subtitle?: string; color?: "green" | "amber" | "red"; progress?: number; href?: string }) {
  const colorClass = color === "green" ? "text-green-500" : color === "amber" ? "text-amber-500" : color === "red" ? "text-red-500" : "text-bone-50";
  const content = (
    <div className={`rounded border border-navy-700 bg-navy-800 px-4 py-3 ${href ? "cursor-pointer hover:bg-navy-800/80" : ""}`}>
      <div className="flex items-center justify-between">
        <p className={`text-2xl font-semibold ${colorClass}`}>{value}</p>
        {progress !== undefined && (
          <svg className="h-8 w-8" viewBox="0 0 36 36">
            <circle cx="18" cy="18" r="15.5" fill="none" stroke="currentColor" strokeWidth="2" className="text-navy-700" />
            <circle cx="18" cy="18" r="15.5" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray={`${progress} ${100 - progress}`} strokeDashoffset="25" strokeLinecap="round" className={colorClass} />
          </svg>
        )}
      </div>
      <p className="mt-1 text-xs text-bone-200">{label}</p>
      {subtitle && <p className="text-xs text-bone-200/60">{subtitle}</p>}
    </div>
  );
  return href ? <Link href={href}>{content}</Link> : content;
}

function AnalysisProgressBar({ analysis }: { analysis: ReturnType<typeof useAnalysisProgress> }) {
  const LABELS: Record<string, string> = { analyzing_change: "Analyzing change impacts", mapping_roles: "Mapping roles", generating_impacts: "Generating persona impacts" };
  const label = analysis.currentStep ? LABELS[analysis.currentStep] ?? analysis.currentStep : "Starting...";
  return (
    <div className="rounded border border-navy-700 bg-navy-800 px-4 py-3">
      <div className="flex items-center gap-2">
        <span className="h-3 w-3 animate-spin rounded-full border-2 border-amber-500 border-t-transparent" />
        <span className="text-sm text-bone-100">{label}</span>
        {analysis.progress && <span className="text-xs text-bone-200">({analysis.progress})</span>}
      </div>
      {analysis.completedSteps.map((step) => (
        <div key={step} className="mt-1 flex items-center gap-2 text-xs text-green-500"><CheckIcon className="h-3 w-3" /> {LABELS[step] ?? step}</div>
      ))}
      <Button variant="ghost" size="sm" onClick={analysis.cancel} className="mt-2">Cancel</Button>
    </div>
  );
}

function ImpactBreakdown({ impacts }: { impacts: ProjectOverviewData["impacts"] }) {
  const high = impacts.filter((i) => i.impact_level === "high").length;
  const medium = impacts.filter((i) => i.impact_level === "medium").length;
  const low = impacts.filter((i) => i.impact_level === "low").length;
  return (
    <div className="flex gap-1.5 text-xs">
      {high > 0 && <span className="rounded bg-red-500/15 px-1.5 py-0.5 text-red-500">{high} high</span>}
      {medium > 0 && <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-500">{medium} medium</span>}
      {low > 0 && <span className="rounded bg-green-500/15 px-1.5 py-0.5 text-green-500">{low} low</span>}
    </div>
  );
}

function DetailField({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs font-medium uppercase tracking-wider text-bone-200">{label}</p>
      <p className="mt-1 text-sm text-bone-100 whitespace-pre-line">{value || "Not set"}</p>
    </div>
  );
}

function CheckIcon({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M3 8.5 6.5 12 13 4" /></svg>;
}

function ChevronIcon({ className }: { className?: string }) {
  return <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6l4 4 4-4" /></svg>;
}
