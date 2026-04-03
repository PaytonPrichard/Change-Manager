"use client";

import { useState, useMemo, useEffect, useRef } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface ProjectListItem {
  id: string;
  name: string;
  change_type: string;
  status: string;
  timeline_start: string | null;
  timeline_end: string | null;
  updated_at: string;
  roleCount: number;
  headcount: number;
  impactCount: number;
  stepsComplete: number;
  analysisReady: boolean;
  analysisStatus: "none" | "current" | "outdated";
}

interface Props {
  projects: ProjectListItem[];
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function ProjectList({ projects }: Props) {
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [typeFilter, setTypeFilter] = useState("all");
  const timerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => {
    timerRef.current = setTimeout(() => setDebouncedSearch(search), 200);
    return () => clearTimeout(timerRef.current);
  }, [search]);

  const filtered = useMemo(() => {
    return projects.filter((p) => {
      if (statusFilter !== "all" && p.status !== statusFilter) return false;
      if (typeFilter !== "all" && p.change_type !== typeFilter) return false;
      if (debouncedSearch) {
        return p.name.toLowerCase().includes(debouncedSearch.toLowerCase());
      }
      return true;
    });
  }, [projects, debouncedSearch, statusFilter, typeFilter]);

  function clearFilters() {
    setSearch("");
    setDebouncedSearch("");
    setStatusFilter("all");
    setTypeFilter("all");
  }

  const hasFilters = search !== "" || statusFilter !== "all" || typeFilter !== "all";

  return (
    <div>
      {/* Filters */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <input
          type="text"
          placeholder="Search projects..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-64 rounded border border-navy-700 bg-navy-800 px-3 py-1.5 text-sm text-bone-50 placeholder:text-bone-200/40 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded border border-navy-700 bg-navy-800 px-3 py-1.5 text-sm text-bone-50 focus:border-amber-500 focus:outline-none"
        >
          <option value="all" className="bg-navy-800">All statuses</option>
          <option value="draft" className="bg-navy-800">Draft</option>
          <option value="active" className="bg-navy-800">Active</option>
          <option value="complete" className="bg-navy-800">Complete</option>
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="rounded border border-navy-700 bg-navy-800 px-3 py-1.5 text-sm text-bone-50 focus:border-amber-500 focus:outline-none"
        >
          <option value="all" className="bg-navy-800">All types</option>
          <option value="process" className="bg-navy-800">Process</option>
          <option value="technology" className="bg-navy-800">Technology</option>
          <option value="structure" className="bg-navy-800">Structure</option>
          <option value="mixed" className="bg-navy-800">Mixed</option>
        </select>
        <span className="text-xs text-bone-200/60">
          Showing {filtered.length} of {projects.length} projects
        </span>
      </div>

      {/* No results */}
      {filtered.length === 0 && hasFilters ? (
        <div className="rounded border border-navy-700 bg-navy-800 px-6 py-12 text-center">
          <p className="text-sm text-bone-200">No projects match your filters.</p>
          <button
            type="button"
            onClick={clearFilters}
            className="mt-3 text-sm font-medium text-amber-500 hover:text-amber-600"
          >
            Clear filters
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded border border-navy-700 bg-navy-800 px-6 py-20">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-navy-700">
            <ProjectIcon className="h-6 w-6 text-bone-200/50" />
          </div>
          <p className="text-sm font-medium text-bone-50">No projects yet</p>
          <p className="mt-1 text-sm text-bone-200">
            Create your first change management project to get started.
          </p>
          <Link href="/projects/new" className="mt-5">
            <Button>New Project</Button>
          </Link>
        </div>
      ) : (
        <div className="overflow-hidden rounded border border-navy-700">
          {/* Header */}
          <div className="flex items-center gap-4 border-b border-navy-700 bg-navy-800 px-5 py-2.5 text-xs font-medium uppercase tracking-wider text-bone-200">
            <span className="min-w-0 flex-1">Project</span>
            <span className="w-24 text-center">Type</span>
            <span className="w-20 text-center">Status</span>
            <span className="w-28 text-center">Analysis</span>
            <span className="w-20 text-right">Roles</span>
            <span className="w-24 text-right">People</span>
            <span className="w-36 text-right">Timeline</span>
            <span className="w-24 text-right">Updated</span>
          </div>

          {/* Rows */}
          {filtered.map((project) => (
            <Link
              key={project.id}
              href={`/projects/${project.id}`}
              className="flex items-center gap-4 border-b border-navy-700/50 px-5 py-3 transition-colors last:border-b-0 hover:bg-navy-800/60"
            >
              {/* Completeness indicator + Name */}
              <span className="flex min-w-0 flex-1 items-center gap-2.5">
                <CompletenessCircle
                  stepsComplete={project.stepsComplete}
                  analysisReady={project.analysisReady}
                />
                <span className="truncate text-sm font-medium text-bone-50">
                  {project.name}
                </span>
                {project.stepsComplete < 4 && !project.analysisReady && (
                  <span className="shrink-0 rounded bg-navy-700 px-1.5 py-0.5 text-xs text-bone-200">
                    Draft
                  </span>
                )}
              </span>

              {/* Change type */}
              <span className="w-24 text-center">
                <span className="inline-block rounded bg-navy-700 px-2 py-0.5 text-xs capitalize text-bone-200">
                  {project.change_type}
                </span>
              </span>

              {/* Status */}
              <span className="w-20 text-center">
                <StatusBadge status={project.status} />
              </span>

              {/* Analysis status */}
              <span className="w-28 text-center">
                <AnalysisBadge status={project.analysisStatus} />
              </span>

              {/* Roles */}
              <span className="w-20 text-right text-xs text-bone-200">
                {project.roleCount > 0 ? `${project.roleCount} roles` : "—"}
              </span>

              {/* People */}
              <span className="w-24 text-right text-xs text-bone-200">
                {project.headcount > 0 ? project.headcount.toLocaleString() : "—"}
              </span>

              {/* Timeline */}
              <span className="w-36 text-right text-xs text-bone-200/60">
                {formatTimeline(project.timeline_start, project.timeline_end)}
              </span>

              {/* Updated */}
              <span className="w-24 text-right text-xs text-bone-200/60">
                {relativeTime(project.updated_at)}
              </span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function CompletenessCircle({
  stepsComplete,
  analysisReady,
}: {
  stepsComplete: number;
  analysisReady: boolean;
}) {
  if (stepsComplete === 4) {
    return (
      <div className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-green-500">
        <svg className="h-2.5 w-2.5 text-navy-950" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 8.5 6.5 12 13 4" />
        </svg>
      </div>
    );
  }

  if (analysisReady) {
    return (
      <div
        className="h-4 w-4 shrink-0 rounded-full border-2 border-amber-500"
        title={`${stepsComplete}/4 steps complete. Analysis ready.`}
      />
    );
  }

  return (
    <div
      className="h-4 w-4 shrink-0 rounded-full border-2 border-amber-500/50"
      title={`${stepsComplete}/4 steps complete. Add roles and dimensions to enable analysis.`}
    />
  );
}

function StatusBadge({ status }: { status: string }) {
  const styles: Record<string, string> = {
    draft: "bg-navy-700 text-bone-200",
    active: "bg-amber-500/15 text-amber-500",
    complete: "bg-green-500/15 text-green-500",
  };
  return (
    <span className={`inline-block rounded px-2 py-0.5 text-xs font-medium capitalize ${styles[status] ?? styles.draft}`}>
      {status}
    </span>
  );
}

function AnalysisBadge({ status }: { status: "none" | "current" | "outdated" }) {
  if (status === "current") {
    return (
      <span className="inline-block rounded bg-green-500/15 px-2 py-0.5 text-xs font-medium text-green-500">
        Analyzed
      </span>
    );
  }
  if (status === "outdated") {
    return (
      <span className="inline-block rounded bg-amber-500/15 px-2 py-0.5 text-xs font-medium text-amber-500">
        Outdated
      </span>
    );
  }
  return <span className="text-xs text-bone-200/30">—</span>;
}

function ProjectIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7" rx="1" />
      <rect x="14" y="3" width="7" height="7" rx="1" />
      <rect x="3" y="14" width="7" height="7" rx="1" />
      <rect x="14" y="14" width="7" height="7" rx="1" />
    </svg>
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatTimeline(start: string | null, end: string | null): string {
  if (!start && !end) return "—";
  const fmt = (d: string) => {
    try {
      return new Date(d).toLocaleDateString("en-US", { month: "short", year: "numeric" });
    } catch { return d; }
  };
  if (start && end) return `${fmt(start)} — ${fmt(end)}`;
  if (start) return `From ${fmt(start)}`;
  return `Until ${fmt(end!)}`;
}

function relativeTime(iso: string): string {
  try {
    const diffMs = Date.now() - new Date(iso).getTime();
    const diffMin = Math.floor(diffMs / 60000);
    const diffHr = Math.floor(diffMs / 3600000);
    const diffDay = Math.floor(diffMs / 86400000);
    if (diffMin < 1) return "Just now";
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHr < 24) return `${diffHr}h ago`;
    if (diffDay < 30) return `${diffDay}d ago`;
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch { return "—"; }
}
