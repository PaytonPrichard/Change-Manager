"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { RegenModal, type RegenReason } from "@/components/ui/regen-modal";
import { trackEdit, trackRegeneration } from "@/lib/analytics/edit-tracker";
import type { ImpactLevel, ResistanceLikelihood } from "@/types";

// ---------------------------------------------------------------------------
// Types — assembled from DB rows + role metadata
// ---------------------------------------------------------------------------

export interface ImpactCardData {
  id: string;
  roleId: string;
  roleTitle: string;
  department: string;
  headcount: number;
  impactLevel: ImpactLevel;
  resistanceLikelihood: ResistanceLikelihood;
  resistanceType: string;
  summary: string;
  keyMessage: string;
  whatChanges: { item: string; description: string; timing: string }[];
  whatStaysSame: { item: string; description: string }[];
  newTools: { tool_name: string; purpose: string; learning_curve: string }[];
  removedProcesses: { process: string; reason_removed: string; replacement: string }[];
  newProcesses: { process: string; description: string; training_needed: boolean }[];
  trainingNeeds: { skill: string; urgency: string; format_suggestion: string }[];
  dayBefore: string;
  dayAfter: string;
  timelineNotes: { phase: string; date_range: string; what_happens: string }[];
  recommendedApproach: string;
}

interface Props {
  data: ImpactCardData;
  projectId: string;
  defaultExpanded?: boolean;
}

// ---------------------------------------------------------------------------
// Badge styles
// ---------------------------------------------------------------------------

const IMPACT_STYLES: Record<ImpactLevel, string> = {
  high: "bg-red-500/15 text-red-500",
  medium: "bg-amber-500/15 text-amber-500",
  low: "bg-green-500/15 text-green-500",
};

const RESISTANCE_STYLES = IMPACT_STYLES;

const URGENCY_STYLES: Record<string, string> = {
  immediate: "bg-red-500/15 text-red-500",
  pre_launch: "bg-amber-500/15 text-amber-500",
  ongoing: "bg-navy-700 text-bone-200",
};

const LEARNING_STYLES: Record<string, string> = {
  easy: "text-green-500",
  moderate: "text-amber-500",
  steep: "text-red-500",
};

const RESISTANCE_TYPE_LABELS: Record<string, string> = {
  autonomy_loss: "Autonomy loss",
  skill_threat: "Skill threat",
  workload_fear: "Workload fear",
  identity_disruption: "Identity disruption",
  trust_deficit: "Trust deficit",
  unclear_benefit: "Unclear benefit",
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function ImpactCard({ data, projectId, defaultExpanded }: Props) {
  const [expanded, setExpanded] = useState(defaultExpanded ?? false);
  const [regenerating, setRegenerating] = useState(false);
  const [regenError, setRegenError] = useState<string | null>(null);
  const [showRegenModal, setShowRegenModal] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);
  const [contentHeight, setContentHeight] = useState<number>(0);

  // Track which fields have been edited this session
  const [editedFields, setEditedFields] = useState<Set<string>>(new Set());

  // Measure content height after layout for smooth animation
  useEffect(() => {
    if (expanded && contentRef.current) {
      requestAnimationFrame(() => {
        if (contentRef.current) {
          setContentHeight(contentRef.current.scrollHeight);
        }
      });
    }
  }, [expanded, data, editedFields]);

  // Regen flow: show modal, then proceed
  function handleRegenClick() {
    setShowRegenModal(true);
  }

  async function handleRegenConfirm(reason: RegenReason | null) {
    setShowRegenModal(false);

    // Track the reason if provided
    if (reason) {
      trackRegeneration({
        projectId,
        sourceType: "persona_impact",
        sourceId: data.id,
        reasonCategory: reason,
      });
    }

    setRegenerating(true);
    setRegenError(null);
    try {
      const res = await fetch("/api/ai/generate-impact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId, roleId: data.roleId }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? "Regeneration failed");
      }
      window.location.reload();
    } catch (err) {
      setRegenError(err instanceof Error ? err.message : "Failed");
    } finally {
      setRegenerating(false);
    }
  }

  // Editable section save handler
  const handleFieldSave = useCallback(
    (fieldName: string, original: string, edited: string, editStartMs: number) => {
      if (original === edited) return;

      const timeToEdit = Math.round((Date.now() - editStartMs) / 1000);
      setEditedFields((prev) => new Set(prev).add(fieldName));

      trackEdit({
        projectId,
        sourceType: "persona_impact",
        sourceId: data.id,
        fieldName,
        originalText: original,
        editedText: edited,
        timeToEditSeconds: timeToEdit,
      });
    },
    [projectId, data.id]
  );

  return (
    <div
      id={`impact-${data.roleId}`}
      className="rounded border border-navy-700 bg-navy-800 transition-colors"
    >
      {/* Regen modal */}
      {showRegenModal && (
        <RegenModal
          onSelect={handleRegenConfirm}
          onCancel={() => setShowRegenModal(false)}
        />
      )}

      {/* Collapsed header */}
      <button
        type="button"
        onClick={() => setExpanded(!expanded)}
        className="flex w-full items-center gap-3 px-5 py-4 text-left"
      >
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-bone-50">
              {data.roleTitle}
            </span>
            <span className="text-xs text-bone-200">{data.department}</span>
            <span className="rounded bg-navy-700 px-1.5 py-0.5 text-xs text-bone-200">
              {data.headcount}
            </span>
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-2">
            <Badge className={IMPACT_STYLES[data.impactLevel]}>
              {data.impactLevel} impact
            </Badge>
            <Badge className={RESISTANCE_STYLES[data.resistanceLikelihood]}>
              {data.resistanceLikelihood} resistance
            </Badge>
            {data.resistanceType && (
              <Badge className="bg-navy-700 text-bone-200">
                {RESISTANCE_TYPE_LABELS[data.resistanceType] ?? data.resistanceType}
              </Badge>
            )}
          </div>
          {data.keyMessage && (
            <p className="mt-2 text-xs text-bone-200 line-clamp-1">
              {data.keyMessage}
            </p>
          )}
        </div>
        <ChevronIcon
          className={`h-4 w-4 shrink-0 text-bone-200 transition-transform duration-200 ${
            expanded ? "rotate-180" : ""
          }`}
        />
      </button>

      {/* Expanded content */}
      <div
        className="overflow-hidden transition-[max-height] duration-300 ease-in-out"
        style={{ maxHeight: expanded ? contentHeight + 40 : 0 }}
      >
        <div ref={contentRef} className="space-y-6 border-t border-navy-700 px-5 py-5">
          {/* Actions */}
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleRegenClick}
              disabled={regenerating}
            >
              {regenerating ? (
                <span className="flex items-center gap-1.5">
                  <span className="h-3 w-3 animate-spin rounded-full border-2 border-amber-500 border-t-transparent" />
                  Regenerating...
                </span>
              ) : (
                "Regenerate"
              )}
            </Button>
            {regenError && (
              <span className="text-xs text-red-500">{regenError}</span>
            )}
          </div>

          {/* Summary */}
          {data.summary && (
            <EditableSection
              title="Summary"
              fieldName="summary"
              value={data.summary}
              edited={editedFields.has("summary")}
              onSave={handleFieldSave}
            />
          )}

          {/* What changes */}
          {data.whatChanges.length > 0 && (
            <Section title="What changes for you" edited={editedFields.has("what_changes")}>
              <div className="space-y-2">
                {data.whatChanges.map((item, i) => (
                  <div key={i} className="rounded bg-navy-800/50 px-3 py-2">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-medium text-bone-50">{item.item}</p>
                      {item.timing && (
                        <span className="shrink-0 text-xs text-bone-200/60">{item.timing}</span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs text-bone-200">{item.description}</p>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* What stays the same */}
          {data.whatStaysSame.length > 0 && (
            <Section title="What stays the same" edited={editedFields.has("what_stays")}>
              <div className="space-y-2">
                {data.whatStaysSame.map((item, i) => (
                  <div key={i} className="rounded bg-navy-800/50 px-3 py-2">
                    <p className="text-sm font-medium text-bone-50">{item.item}</p>
                    <p className="mt-0.5 text-xs text-bone-200">{item.description}</p>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* New tools */}
          {data.newTools.length > 0 && (
            <Section title="New tools" edited={editedFields.has("new_tools")}>
              <div className="space-y-2">
                {data.newTools.map((tool, i) => (
                  <div key={i} className="flex items-start justify-between rounded bg-navy-800/50 px-3 py-2">
                    <div>
                      <p className="text-sm font-medium text-bone-50">{tool.tool_name}</p>
                      <p className="mt-0.5 text-xs text-bone-200">{tool.purpose}</p>
                    </div>
                    <span className={`shrink-0 text-xs font-medium capitalize ${LEARNING_STYLES[tool.learning_curve] ?? "text-bone-200"}`}>
                      {tool.learning_curve}
                    </span>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Day in the life */}
          {(data.dayBefore || data.dayAfter) && (
            <Section title="A day in your life">
              <div className="grid grid-cols-2 gap-4">
                <div className="rounded border border-navy-700 bg-navy-800/30 p-3 opacity-60">
                  <p className="mb-1.5 text-xs font-medium uppercase tracking-wider text-bone-200/60">Before</p>
                  <p className="text-sm leading-relaxed text-bone-200">{data.dayBefore}</p>
                </div>
                <div className="rounded border border-amber-500/20 bg-amber-500/5 p-3">
                  <p className="mb-1.5 text-xs font-medium uppercase tracking-wider text-amber-500">After</p>
                  <p className="text-sm leading-relaxed text-bone-100">{data.dayAfter}</p>
                </div>
              </div>
            </Section>
          )}

          {/* Training needs */}
          {data.trainingNeeds.length > 0 && (
            <Section title="Training needs">
              <div className="overflow-x-auto rounded border border-navy-700">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-navy-700 bg-navy-800 text-xs font-medium uppercase tracking-wider text-bone-200">
                      <th className="px-3 py-2">Skill</th>
                      <th className="px-3 py-2">Urgency</th>
                      <th className="px-3 py-2">Format</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.trainingNeeds.map((need, i) => (
                      <tr key={i} className="border-b border-navy-700/50 last:border-b-0">
                        <td className="px-3 py-2 text-bone-50">{need.skill}</td>
                        <td className="px-3 py-2">
                          <Badge className={URGENCY_STYLES[need.urgency] ?? "bg-navy-700 text-bone-200"}>
                            {need.urgency.replace("_", " ")}
                          </Badge>
                        </td>
                        <td className="px-3 py-2 text-bone-200">{need.format_suggestion}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Section>
          )}

          {/* Timeline */}
          {data.timelineNotes.length > 0 && (
            <Section title="Timeline">
              <div className="relative ml-3 border-l border-navy-700 pl-6">
                {data.timelineNotes.map((phase, i) => (
                  <div key={i} className="relative mb-6 last:mb-0">
                    <div className="absolute -left-[31px] top-0.5 h-3 w-3 rounded-full border-2 border-amber-500 bg-navy-900" />
                    <p className="text-sm font-medium text-bone-50">{phase.phase}</p>
                    <p className="text-xs text-amber-500/80">{phase.date_range}</p>
                    <p className="mt-1 text-xs text-bone-200">{phase.what_happens}</p>
                  </div>
                ))}
              </div>
            </Section>
          )}

          {/* Recommended approach */}
          {data.recommendedApproach && (
            <EditableSection
              title="Recommended engagement approach"
              fieldName="recommended_approach"
              value={data.recommendedApproach}
              edited={editedFields.has("recommended_approach")}
              onSave={handleFieldSave}
            />
          )}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Editable text section — tracks edit timing and saves metrics
// ---------------------------------------------------------------------------

function EditableSection({
  title,
  fieldName,
  value,
  edited,
  onSave,
}: {
  title: string;
  fieldName: string;
  value: string;
  edited: boolean;
  onSave: (fieldName: string, original: string, edited: string, editStartMs: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(value);
  const editStartRef = useRef<number>(0);

  function startEdit() {
    setText(value);
    editStartRef.current = Date.now();
    setEditing(true);
  }

  function saveEdit() {
    setEditing(false);
    onSave(fieldName, value, text, editStartRef.current);
  }

  function cancelEdit() {
    setText(value);
    setEditing(false);
  }

  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <p className="text-xs font-medium uppercase tracking-wider text-bone-200">
          {title}
        </p>
        {edited && (
          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-xs text-amber-500">
            edited
          </span>
        )}
        {!editing && (
          <button
            type="button"
            onClick={startEdit}
            className="text-xs text-bone-200/40 hover:text-amber-500"
          >
            Edit
          </button>
        )}
      </div>
      {editing ? (
        <div className="space-y-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={4}
            className="block w-full rounded border border-navy-700 bg-navy-800 px-3 py-2 text-sm text-bone-50 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
          <div className="flex gap-2">
            <Button size="sm" onClick={saveEdit}>Save</Button>
            <Button variant="ghost" size="sm" onClick={cancelEdit}>Cancel</Button>
          </div>
        </div>
      ) : (
        <p className="text-sm text-bone-100">{value}</p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

function Section({
  title,
  edited,
  children,
}: {
  title: string;
  edited?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-2">
        <p className="text-xs font-medium uppercase tracking-wider text-bone-200">
          {title}
        </p>
        {edited && (
          <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-xs text-amber-500">
            edited
          </span>
        )}
      </div>
      {children}
    </div>
  );
}

function Badge({
  className,
  children,
}: {
  className: string;
  children: React.ReactNode;
}) {
  return (
    <span className={`rounded px-1.5 py-0.5 text-xs font-medium capitalize ${className}`}>
      {children}
    </span>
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
