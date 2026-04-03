"use client";

import { useState, useMemo, useCallback, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { useToast } from "@/components/ui/toast";
import { createClient } from "@/lib/supabase/client";
import { PlaybookCalendar } from "@/components/project/playbook-calendar";
import { CommsSwimlane } from "@/components/project/comms-swimlane";
import type { PlaybookPhase, PlaybookAction, ActionType, ActionPriority, PhaseType } from "@/types";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface Props {
  projectId: string;
  analysisComplete: boolean;
  phases: PlaybookPhase[];
  actions: PlaybookAction[];
  roleTitles: string[];
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const ACTION_TYPE_COLORS: Record<ActionType, string> = {
  communication: "bg-blue-500/15 text-blue-400",
  training: "bg-purple-500/15 text-purple-400",
  engagement: "bg-amber-500/15 text-amber-500",
  manager_action: "bg-teal-500/15 text-teal-400",
  milestone_check: "bg-rose-500/15 text-rose-400",
};

const ACTION_TYPE_OPTIONS: ActionType[] = [
  "communication",
  "training",
  "engagement",
  "manager_action",
  "milestone_check",
];

const OWNER_OPTIONS = [
  "Change Lead",
  "HR Business Partner",
  "Department Manager",
  "Executive Sponsor",
  "Training Lead",
];

const PRIORITY_OPTIONS: ActionPriority[] = ["critical", "important", "nice_to_have"];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function formatDate(iso: string | null): string {
  if (!iso) return "\u2014";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function shortDate(iso: string | null): string {
  if (!iso) return "\u2014";
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function toInputDate(iso: string | null): string {
  if (!iso) return "";
  return iso.slice(0, 10);
}

function daysRemaining(endDate: string | null): number | null {
  if (!endDate) return null;
  const end = new Date(endDate);
  const now = new Date();
  return Math.ceil((end.getTime() - now.getTime()) / 86_400_000);
}

function getMonday(d: Date): Date {
  const date = new Date(d);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

function weekKey(iso: string | null): string {
  if (!iso) return "unscheduled";
  const monday = getMonday(new Date(iso));
  return monday.toISOString().slice(0, 10);
}

function weekLabel(key: string): string {
  if (key === "unscheduled") return "Unscheduled";
  const d = new Date(key + "T00:00:00");
  return `Week of ${d.toLocaleDateString("en-US", { month: "short", day: "numeric" })}`;
}

function isOverdue(action: PlaybookAction): boolean {
  if (!action.due_date || action.completed) return false;
  return new Date(action.due_date) < new Date();
}

function isDueThisWeek(action: PlaybookAction): boolean {
  if (!action.due_date || action.completed) return false;
  const now = new Date();
  const monday = getMonday(now);
  const sunday = new Date(monday);
  sunday.setDate(sunday.getDate() + 6);
  sunday.setHours(23, 59, 59, 999);
  const due = new Date(action.due_date);
  return due >= monday && due <= sunday;
}

function groupByWeek(
  actions: PlaybookAction[]
): { weekKey: string; actions: PlaybookAction[] }[] {
  const map = new Map<string, PlaybookAction[]>();
  for (const action of actions) {
    const key = weekKey(action.due_date);
    const list = map.get(key) ?? [];
    list.push(action);
    map.set(key, list);
  }
  const entries = Array.from(map.entries()).map(([k, v]) => ({
    weekKey: k,
    actions: v,
  }));
  entries.sort((a, b) => {
    if (a.weekKey === "unscheduled") return 1;
    if (b.weekKey === "unscheduled") return -1;
    return a.weekKey.localeCompare(b.weekKey);
  });
  return entries;
}

function phaseActionsCompleted(
  phaseId: string,
  actions: PlaybookAction[]
): { completed: number; total: number } {
  const phaseActions = actions.filter((a) => a.phase_id === phaseId);
  return {
    completed: phaseActions.filter((a) => a.completed).length,
    total: phaseActions.length,
  };
}

function detectCurrentPhase(phases: PlaybookPhase[]): string | null {
  const now = new Date();
  for (const phase of phases) {
    if (!phase.start_date || !phase.end_date) continue;
    if (new Date(phase.start_date) <= now && new Date(phase.end_date) >= now)
      return phase.id;
  }
  for (const phase of phases) {
    if (!phase.end_date) continue;
    if (new Date(phase.end_date) >= now) return phase.id;
  }
  return phases[0]?.id ?? null;
}

function phaseIsCompleted(
  phase: PlaybookPhase,
  actions: PlaybookAction[]
): boolean {
  if (phase.status === "completed") return true;
  if (!phase.end_date) return false;
  const { completed, total } = phaseActionsCompleted(phase.id, actions);
  return total > 0 && completed === total && new Date(phase.end_date) < new Date();
}

const PHASE_ORDER: PhaseType[] = ["pre_change", "transition", "post_go_live"];

function priorityActionsComplete(phaseId: string, actions: PlaybookAction[]): boolean {
  const phaseActions = actions.filter((a) => a.phase_id === phaseId);
  if (phaseActions.length === 0) return false;
  const priority = phaseActions.filter(
    (a) => a.priority === "critical" || a.priority === "important"
  );
  if (priority.length === 0) return true;
  return priority.every((a) => a.completed);
}

function getOverdueActions(actions: PlaybookAction[]): PlaybookAction[] {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return actions.filter(
    (a) => a.due_date && !a.completed && new Date(a.due_date) < now
  );
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function PlaybookView({
  projectId,
  analysisComplete,
  phases: initialPhases,
  actions: initialActions,
  roleTitles,
}: Props) {
  const router = useRouter();
  const { showToast } = useToast();
  const supabase = createClient();

  const [phases, setPhases] = useState(initialPhases);
  const [actions, setActions] = useState(initialActions);
  const [generating, setGenerating] = useState(false);
  const [showRegenConfirm, setShowRegenConfirm] = useState(false);
  const [overdueBannerOpen, setOverdueBannerOpen] = useState(false);
  const [viewMode, setViewMode] = useState<"timeline" | "calendar">("timeline");

  const hasPlaybook = phases.length > 0;
  const defaultPhaseId = useMemo(() => detectCurrentPhase(phases), [phases]);
  const [selectedPhaseId, setSelectedPhaseId] = useState<string | null>(defaultPhaseId);

  const selectedPhase = phases.find((p) => p.id === selectedPhaseId) ?? null;
  const selectedActions = actions.filter((a) => a.phase_id === selectedPhaseId);
  const weekGroups = useMemo(() => groupByWeek(selectedActions), [selectedActions]);

  // Overdue actions across all phases
  const overdueActions = useMemo(() => getOverdueActions(actions), [actions]);

  // Phase transition state
  const currentPhaseIdx = selectedPhase
    ? PHASE_ORDER.indexOf(selectedPhase.phase_type)
    : -1;
  const nextPhase =
    currentPhaseIdx >= 0 && currentPhaseIdx < PHASE_ORDER.length - 1
      ? phases.find((p) => p.phase_type === PHASE_ORDER[currentPhaseIdx + 1])
      : null;
  const showTransitionPrompt =
    selectedPhase &&
    priorityActionsComplete(selectedPhase.id, actions) &&
    selectedPhase.status !== "completed";

  const isPlaybookComplete =
    selectedPhase?.phase_type === "post_go_live" &&
    selectedPhase.status !== "completed" &&
    priorityActionsComplete(selectedPhase.id, actions);

  // ----- Auto-detect phase status on mount -----

  useEffect(() => {
    if (!hasPlaybook) return;
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    const updates: { id: string; status: "active" | "completed" }[] = [];

    for (const phase of phases) {
      if (phase.status === "completed") continue;

      if (phase.start_date && phase.end_date) {
        const start = new Date(phase.start_date);
        const end = new Date(phase.end_date);

        // Today is within the phase range and it's still upcoming -> active
        if (now >= start && now <= end && phase.status === "upcoming") {
          updates.push({ id: phase.id, status: "active" });
        }
        // Past end date and still upcoming -> mark active (behind schedule)
        if (now > end && phase.status === "upcoming") {
          updates.push({ id: phase.id, status: "active" });
        }
      }
    }

    if (updates.length === 0) return;

    // Apply optimistically
    setPhases((prev) =>
      prev.map((p) => {
        const u = updates.find((x) => x.id === p.id);
        return u ? { ...p, status: u.status } : p;
      })
    );

    // Persist to Supabase
    for (const u of updates) {
      supabase
        .from("playbook_phases")
        .update({ status: u.status })
        .eq("id", u.id)
        .then();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ----- Reschedule overdue action -----

  const rescheduleAction = useCallback(
    async (actionId: string, newDate: string) => {
      setActions((prev) =>
        prev.map((a) => (a.id === actionId ? { ...a, due_date: newDate } : a))
      );
      const { error } = await supabase
        .from("playbook_actions")
        .update({ due_date: newDate })
        .eq("id", actionId);
      if (error) {
        showToast("Failed to reschedule", "error");
        // revert on next render via refresh
        router.refresh();
      } else {
        showToast("Action rescheduled");
      }
    },
    [supabase, showToast, router]
  );

  // ----- Phase transition -----

  const transitionToNextPhase = useCallback(async () => {
    if (!selectedPhase || !nextPhase) return;

    setPhases((prev) =>
      prev.map((p) => {
        if (p.id === selectedPhase.id) return { ...p, status: "completed" as const };
        if (p.id === nextPhase.id) return { ...p, status: "active" as const };
        return p;
      })
    );
    setSelectedPhaseId(nextPhase.id);

    const [r1, r2] = await Promise.all([
      supabase
        .from("playbook_phases")
        .update({ status: "completed" })
        .eq("id", selectedPhase.id),
      supabase
        .from("playbook_phases")
        .update({ status: "active" })
        .eq("id", nextPhase.id),
    ]);

    if (r1.error || r2.error) {
      showToast("Failed to update phase status", "error");
      router.refresh();
    } else {
      showToast(`Transitioned to ${nextPhase.name}`);
    }
  }, [selectedPhase, nextPhase, supabase, showToast, router]);

  // ----- Mark playbook complete -----

  const markPlaybookComplete = useCallback(async () => {
    if (!selectedPhase) return;

    setPhases((prev) =>
      prev.map((p) =>
        p.id === selectedPhase.id ? { ...p, status: "completed" as const } : p
      )
    );

    const { error } = await supabase
      .from("playbook_phases")
      .update({ status: "completed" })
      .eq("id", selectedPhase.id);

    if (error) {
      showToast("Failed to update phase status", "error");
      router.refresh();
    } else {
      showToast("Playbook complete");
    }
  }, [selectedPhase, supabase, showToast, router]);

  // ----- Generate / Regenerate -----

  async function handleGenerate() {
    setGenerating(true);
    try {
      const res = await fetch("/api/ai/generate-playbook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "Generation failed");
      }
      showToast("Playbook generated");
      router.refresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Generation failed";
      showToast(msg, "error");
    } finally {
      setGenerating(false);
      setShowRegenConfirm(false);
    }
  }

  // ----- Toggle completion -----

  const toggleComplete = useCallback(
    async (action: PlaybookAction) => {
      const newCompleted = !action.completed;
      const newCompletedAt = newCompleted ? new Date().toISOString() : null;

      setActions((prev) =>
        prev.map((a) =>
          a.id === action.id
            ? { ...a, completed: newCompleted, completed_at: newCompletedAt }
            : a
        )
      );

      const { error } = await supabase
        .from("playbook_actions")
        .update({ completed: newCompleted, completed_at: newCompletedAt })
        .eq("id", action.id);

      if (error) {
        setActions((prev) =>
          prev.map((a) =>
            a.id === action.id
              ? { ...a, completed: action.completed, completed_at: action.completed_at }
              : a
          )
        );
        showToast("Failed to update action", "error");
      }
    },
    [supabase, showToast]
  );

  // ----- Delete action -----

  const deleteAction = useCallback(
    async (actionId: string) => {
      const prev = actions;
      setActions((a) => a.filter((x) => x.id !== actionId));

      const { error } = await supabase
        .from("playbook_actions")
        .delete()
        .eq("id", actionId);

      if (error) {
        setActions(prev);
        showToast("Failed to delete action", "error");
      } else {
        showToast("Action deleted");
      }
    },
    [actions, supabase, showToast]
  );

  // ----- Save edit -----

  const saveEdit = useCallback(
    async (
      actionId: string,
      updates: {
        title: string;
        description: string;
        due_date: string | null;
        owner: string;
      }
    ) => {
      const prev = actions;
      setActions((a) =>
        a.map((x) => (x.id === actionId ? { ...x, ...updates } : x))
      );

      const { error } = await supabase
        .from("playbook_actions")
        .update(updates)
        .eq("id", actionId);

      if (error) {
        setActions(prev);
        showToast("Failed to save changes", "error");
        return false;
      }
      showToast("Action updated");
      return true;
    },
    [actions, supabase, showToast]
  );

  // ----- Add action -----

  const addAction = useCallback(
    async (data: {
      title: string;
      description: string;
      action_type: ActionType;
      target_audience: string;
      owner: string;
      due_date: string | null;
      priority: ActionPriority;
    }) => {
      if (!selectedPhaseId) return false;

      const { data: inserted, error } = await supabase
        .from("playbook_actions")
        .insert({
          phase_id: selectedPhaseId,
          project_id: projectId,
          action_type: data.action_type,
          title: data.title,
          description: data.description,
          target_audience: data.target_audience,
          owner: data.owner,
          due_date: data.due_date || null,
          priority: data.priority,
          ai_generated: false,
        })
        .select("*")
        .single();

      if (error || !inserted) {
        showToast("Failed to add action", "error");
        return false;
      }

      setActions((prev) => [...prev, inserted as PlaybookAction]);
      showToast("Action added");
      return true;
    },
    [selectedPhaseId, projectId, supabase, showToast]
  );

  // ----- Generate comm for action -----

  const generateCommForAction = useCallback(
    async (action: PlaybookAction) => {
      try {
        const res = await fetch("/api/ai/generate-comms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId,
            commType: "leadership",
            targetAudience: action.target_audience,
            tone: "conversational",
          }),
        });
        if (!res.ok) throw new Error("Generation failed");
        const data = await res.json();
        const commId = data.id as string;

        // Link the communication to this action
        const { error: linkErr } = await supabase
          .from("playbook_actions")
          .update({ linked_communication_id: commId })
          .eq("id", action.id);

        if (linkErr) {
          showToast("Communication generated but linking failed", "error");
          return;
        }

        setActions((prev) =>
          prev.map((a) =>
            a.id === action.id ? { ...a, linked_communication_id: commId } : a
          )
        );

        showToast("Communication generated and linked");
      } catch {
        showToast("Failed to generate communication", "error");
      }
    },
    [projectId, supabase, showToast]
  );

  // ------ Empty state ------

  if (!hasPlaybook) {
    return (
      <div className="flex flex-col items-center justify-center rounded border border-navy-700 bg-navy-800 px-6 py-20">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-navy-700">
          <svg
            className="h-6 w-6 text-bone-200/50"
            fill="none"
            viewBox="0 0 24 24"
            strokeWidth={1.5}
            stroke="currentColor"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 0 0 2.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 0 0-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 0 0 .75-.75 2.25 2.25 0 0 0-.1-.664m-5.8 0A2.251 2.251 0 0 1 13.5 2.25H15a2.251 2.251 0 0 1 2.15 1.586m-5.8 0c-.376.023-.75.05-1.124.08C9.095 4.01 8.25 4.973 8.25 6.108V8.25m0 0H4.875c-.621 0-1.125.504-1.125 1.125v11.25c0 .621.504 1.125 1.125 1.125h9.75c.621 0 1.125-.504 1.125-1.125V9.375c0-.621-.504-1.125-1.125-1.125H8.25ZM6.75 12h.008v.008H6.75V12Zm0 3h.008v.008H6.75V15Zm0 3h.008v.008H6.75V18Z"
            />
          </svg>
        </div>
        <p className="text-sm font-medium text-bone-50">
          Generate a people experience playbook for this transformation
        </p>
        <p className="mt-2 max-w-md text-center text-sm text-bone-200">
          The playbook creates a phased action plan covering communications,
          training, stakeholder engagement, and manager preparation for every
          role in the project.
        </p>
        <div className="relative mt-5">
          <Button
            onClick={handleGenerate}
            disabled={!analysisComplete || generating}
          >
            {generating ? (
              <>
                <span className="mr-2 h-3.5 w-3.5 animate-spin rounded-full border-2 border-navy-950 border-t-transparent" />
                Generating...
              </>
            ) : (
              "Generate Playbook"
            )}
          </Button>
          {!analysisComplete && (
            <p className="mt-2 text-xs text-bone-200/50">
              Run analysis first to enable playbook generation.
            </p>
          )}
        </div>
      </div>
    );
  }

  // ------ Populated state ------

  const phaseProgress = selectedPhase
    ? phaseActionsCompleted(selectedPhase.id, actions)
    : null;

  const remaining = selectedPhase ? daysRemaining(selectedPhase.end_date) : null;

  return (
    <div>
      {/* Top bar */}
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight text-bone-50">
          People Experience Playbook
        </h1>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => setShowRegenConfirm(true)}
          disabled={generating}
        >
          {generating ? (
            <>
              <span className="mr-2 h-3 w-3 animate-spin rounded-full border-2 border-bone-100 border-t-transparent" />
              Regenerating...
            </>
          ) : (
            "Regenerate"
          )}
        </Button>
      </div>

      {/* Overdue actions banner */}
      {overdueActions.length > 0 && (
        <div className="mb-6 rounded border border-red-500/30 bg-red-500/5">
          <button
            onClick={() => setOverdueBannerOpen(!overdueBannerOpen)}
            className="flex w-full items-center justify-between px-4 py-3"
          >
            <div className="flex items-center gap-2">
              <svg className="h-4 w-4 text-red-500" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.007v.008H12v-.008Z" />
              </svg>
              <span className="text-sm font-medium text-red-500">
                {overdueActions.length} overdue action{overdueActions.length !== 1 ? "s" : ""} need{overdueActions.length === 1 ? "s" : ""} attention
              </span>
            </div>
            <svg
              className={`h-4 w-4 text-red-500 transition-transform ${overdueBannerOpen ? "rotate-180" : ""}`}
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2}
              stroke="currentColor"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
            </svg>
          </button>
          {overdueBannerOpen && (
            <div className="border-t border-red-500/20 px-4 pb-3 pt-2">
              <div className="space-y-2">
                {overdueActions.map((action) => (
                  <OverdueActionRow
                    key={action.id}
                    action={action}
                    onReschedule={rescheduleAction}
                    onMarkComplete={() => toggleComplete(action)}
                  />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Phase selector pills */}
      <div className="mb-6 flex gap-3">
        {phases.map((phase) => {
          const progress = phaseActionsCompleted(phase.id, actions);
          const isSelected = phase.id === selectedPhaseId;
          const isComplete = phaseIsCompleted(phase, actions);
          const isCurrent = phase.id === defaultPhaseId;

          return (
            <button
              key={phase.id}
              onClick={() => setSelectedPhaseId(phase.id)}
              className={`flex flex-1 flex-col rounded border px-4 py-3 text-left transition-colors ${
                isSelected
                  ? "border-amber-500 bg-navy-800"
                  : isCurrent
                    ? "border-navy-700 bg-navy-800 hover:border-amber-500/50"
                    : "border-navy-700 bg-navy-800/50 hover:border-navy-700 hover:bg-navy-800"
              }`}
            >
              <div className="flex items-center gap-2">
                {isComplete && (
                  <svg className="h-4 w-4 text-green-500" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
                  </svg>
                )}
                <span
                  className={`text-sm font-medium ${
                    isSelected ? "text-amber-500" : isComplete ? "text-green-500" : "text-bone-50"
                  }`}
                >
                  {phase.name}
                </span>
              </div>
              <span className="mt-1 text-xs text-bone-200/60">
                {shortDate(phase.start_date)} – {shortDate(phase.end_date)}
              </span>
              <div className="mt-2 flex items-center gap-2">
                <div className="h-1 flex-1 rounded-full bg-navy-700">
                  <div
                    className="h-1 rounded-full bg-amber-500 transition-all"
                    style={{
                      width: progress.total > 0 ? `${(progress.completed / progress.total) * 100}%` : "0%",
                    }}
                  />
                </div>
                <span className="text-xs text-bone-200/50">
                  {progress.completed}/{progress.total}
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Phase status strip */}
      {selectedPhase && phaseProgress && (
        <Card className="mb-6 flex items-center justify-between p-4">
          <div className="flex items-center gap-4">
            <div>
              <p className="text-sm font-medium text-bone-50">{selectedPhase.name}</p>
              <p className="text-xs text-bone-200/60">
                {formatDate(selectedPhase.start_date)} – {formatDate(selectedPhase.end_date)}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <div className="h-2 w-40 rounded-full bg-navy-700">
                <div
                  className="h-2 rounded-full bg-amber-500 transition-all"
                  style={{
                    width: phaseProgress.total > 0 ? `${(phaseProgress.completed / phaseProgress.total) * 100}%` : "0%",
                  }}
                />
              </div>
              <span className="text-sm text-bone-200">
                {phaseProgress.completed} of {phaseProgress.total} actions completed
              </span>
            </div>
          </div>
          {remaining !== null && (
            <span
              className={`text-sm font-medium ${
                remaining < 0 ? "text-red-500" : remaining <= 7 ? "text-amber-500" : "text-bone-200"
              }`}
            >
              {remaining < 0 ? `${Math.abs(remaining)} days overdue` : `${remaining} days remaining`}
            </span>
          )}
        </Card>
      )}

      {/* Phase transition / playbook complete prompt */}
      {showTransitionPrompt && !isPlaybookComplete && nextPhase && (
        <div className="mb-6 rounded border border-green-500/30 bg-green-500/5 px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <svg className="h-4 w-4 text-green-500" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z" />
              </svg>
              <span className="text-sm text-bone-50">
                All priority actions complete. Ready to move to{" "}
                <span className="font-medium">{nextPhase.name}</span>?
              </span>
            </div>
            <Button size="sm" onClick={transitionToNextPhase}>
              Transition to {nextPhase.name}
            </Button>
          </div>
        </div>
      )}

      {isPlaybookComplete && (
        <div className="mb-6 rounded border border-green-500/30 bg-green-500/5 px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <svg className="h-4 w-4 text-green-500" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" d="M11.48 3.499a.562.562 0 0 1 1.04 0l2.125 5.111a.563.563 0 0 0 .475.345l5.518.442c.499.04.701.663.321.988l-4.204 3.602a.563.563 0 0 0-.182.557l1.285 5.385a.562.562 0 0 1-.84.61l-4.725-2.885a.562.562 0 0 0-.586 0L6.982 20.54a.562.562 0 0 1-.84-.61l1.285-5.386a.562.562 0 0 0-.182-.557l-4.204-3.602a.562.562 0 0 1 .321-.988l5.518-.442a.563.563 0 0 0 .475-.345L11.48 3.5Z" />
              </svg>
              <span className="text-sm text-bone-50">
                Playbook complete. All phases finished.
              </span>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="secondary" onClick={markPlaybookComplete}>
                Mark complete
              </Button>
              <Button
                size="sm"
                onClick={() => {
                  window.location.href = `/projects/${projectId}/comms`;
                }}
              >
                Export summary
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* View toggle */}
      <div className="mb-4 flex items-center gap-1 rounded border border-navy-700 bg-navy-800 p-1 self-start w-fit">
        <button
          onClick={() => setViewMode("timeline")}
          className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
            viewMode === "timeline"
              ? "bg-navy-700 text-amber-500"
              : "text-bone-200 hover:text-bone-50"
          }`}
        >
          Timeline
        </button>
        <button
          onClick={() => setViewMode("calendar")}
          className={`rounded px-3 py-1.5 text-xs font-medium transition-colors ${
            viewMode === "calendar"
              ? "bg-navy-700 text-amber-500"
              : "text-bone-200 hover:text-bone-50"
          }`}
        >
          Calendar
        </button>
      </div>

      {viewMode === "timeline" ? (
        <>
          {/* Action timeline grouped by week */}
          {selectedActions.length === 0 ? (
            <div className="rounded border border-navy-700 bg-navy-800 px-6 py-12 text-center">
              <p className="text-sm text-bone-200">No actions in this phase.</p>
            </div>
          ) : (
            <div className="space-y-6">
              {weekGroups.map((group) => (
                <WeekSection
                  key={group.weekKey}
                  weekKey={group.weekKey}
                  actions={group.actions}
                  projectId={projectId}
                  phaseId={selectedPhaseId!}
                  roleTitles={roleTitles}
                  onToggleComplete={toggleComplete}
                  onDelete={deleteAction}
                  onSaveEdit={saveEdit}
                  onAddAction={addAction}
                  onGenerateComm={generateCommForAction}
                />
              ))}
            </div>
          )}

          {/* Add action for empty phases */}
          {selectedActions.length === 0 && selectedPhaseId && (
            <div className="mt-4">
              <AddActionForm
                roleTitles={roleTitles}
                onAdd={addAction}
              />
            </div>
          )}
        </>
      ) : (
        <>
          <PlaybookCalendar
            actions={actions}
            onToggleComplete={toggleComplete}
          />
          <CommsSwimlane
            projectId={projectId}
            actions={actions}
            onGenerateComm={generateCommForAction}
          />
        </>
      )}

      {/* Regenerate confirmation modal */}
      {showRegenConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70">
          <div className="w-full max-w-sm rounded border border-navy-700 bg-navy-800 p-5 shadow-xl">
            <h2 className="text-lg font-semibold text-bone-50">Regenerate playbook?</h2>
            <p className="mt-2 text-sm text-bone-200">
              This will replace the current playbook, including all phases and actions. Any manual
              edits or completion status will be lost.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <Button variant="ghost" size="sm" onClick={() => setShowRegenConfirm(false)} disabled={generating}>
                Cancel
              </Button>
              <Button size="sm" onClick={handleGenerate} disabled={generating}>
                {generating ? (
                  <>
                    <span className="mr-2 h-3 w-3 animate-spin rounded-full border-2 border-navy-950 border-t-transparent" />
                    Regenerating...
                  </>
                ) : (
                  "Regenerate"
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ===========================================================================
// OverdueActionRow
// ===========================================================================

function OverdueActionRow({
  action,
  onReschedule,
  onMarkComplete,
}: {
  action: PlaybookAction;
  onReschedule: (actionId: string, newDate: string) => void;
  onMarkComplete: () => void;
}) {
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [newDate, setNewDate] = useState("");

  return (
    <div className="flex items-center justify-between gap-3 rounded border border-navy-700 bg-navy-800 px-3 py-2">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-bone-50">{action.title}</p>
        <div className="mt-0.5 flex items-center gap-2 text-xs text-bone-200/50">
          <span className="text-red-500">Due {shortDate(action.due_date)}</span>
          <span>{action.target_audience}</span>
        </div>
      </div>
      <div className="flex flex-shrink-0 items-center gap-2">
        {showDatePicker ? (
          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="rounded border border-navy-700 bg-navy-900 px-2 py-1 text-xs text-bone-50 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
              autoFocus
            />
            <Button
              size="sm"
              disabled={!newDate}
              onClick={() => {
                onReschedule(action.id, newDate);
                setShowDatePicker(false);
              }}
            >
              Save
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setShowDatePicker(false)}>
              Cancel
            </Button>
          </div>
        ) : (
          <>
            <button
              onClick={() => setShowDatePicker(true)}
              className="text-xs font-medium text-amber-500 hover:text-amber-600"
            >
              Reschedule
            </button>
            <button
              onClick={onMarkComplete}
              className="text-xs font-medium text-green-500 hover:text-green-600"
            >
              Mark complete
            </button>
          </>
        )}
      </div>
    </div>
  );
}

// ===========================================================================
// WeekSection
// ===========================================================================

interface WeekSectionProps {
  weekKey: string;
  actions: PlaybookAction[];
  projectId: string;
  phaseId: string;
  roleTitles: string[];
  onToggleComplete: (action: PlaybookAction) => void;
  onDelete: (actionId: string) => void;
  onSaveEdit: (
    actionId: string,
    updates: { title: string; description: string; due_date: string | null; owner: string }
  ) => Promise<boolean>;
  onAddAction: (data: {
    title: string;
    description: string;
    action_type: ActionType;
    target_audience: string;
    owner: string;
    due_date: string | null;
    priority: ActionPriority;
  }) => Promise<boolean>;
  onGenerateComm: (action: PlaybookAction) => void;
}

function WeekSection({
  weekKey: wk,
  actions,
  roleTitles,
  onToggleComplete,
  onDelete,
  onSaveEdit,
  onAddAction,
  onGenerateComm,
}: WeekSectionProps) {
  const [showAddForm, setShowAddForm] = useState(false);

  return (
    <div>
      <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-bone-200">
        {weekLabel(wk)}
      </h3>
      <div className="space-y-2">
        {actions.map((action) => (
          <ActionCard
            key={action.id}
            action={action}
            onToggleComplete={onToggleComplete}
            onDelete={onDelete}
            onSaveEdit={onSaveEdit}
            onGenerateComm={onGenerateComm}
            roleTitles={roleTitles}
          />
        ))}
      </div>
      {showAddForm ? (
        <div className="mt-2">
          <AddActionForm
            roleTitles={roleTitles}
            defaultDueDate={wk !== "unscheduled" ? wk : undefined}
            onAdd={async (data) => {
              const ok = await onAddAction(data);
              if (ok) setShowAddForm(false);
              return ok;
            }}
            onCancel={() => setShowAddForm(false)}
          />
        </div>
      ) : (
        <button
          onClick={() => setShowAddForm(true)}
          className="mt-2 flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium text-bone-200/60 transition-colors hover:bg-navy-800 hover:text-bone-200"
        >
          <svg className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
          </svg>
          Add action
        </button>
      )}
    </div>
  );
}

// ===========================================================================
// ActionCard
// ===========================================================================

interface ActionCardProps {
  action: PlaybookAction;
  roleTitles: string[];
  onToggleComplete: (action: PlaybookAction) => void;
  onDelete: (actionId: string) => void;
  onSaveEdit: (
    actionId: string,
    updates: { title: string; description: string; due_date: string | null; owner: string }
  ) => Promise<boolean>;
  onGenerateComm: (action: PlaybookAction) => void;
}

function ActionCard({
  action,
  roleTitles,
  onToggleComplete,
  onDelete,
  onSaveEdit,
  onGenerateComm,
}: ActionCardProps) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [generatingComm, setGeneratingComm] = useState(false);

  // Edit state
  const [editTitle, setEditTitle] = useState(action.title);
  const [editDesc, setEditDesc] = useState(action.description);
  const [editDue, setEditDue] = useState(toInputDate(action.due_date));
  const [editOwner, setEditOwner] = useState(action.owner);
  const [saving, setSaving] = useState(false);

  function startEdit() {
    setEditTitle(action.title);
    setEditDesc(action.description);
    setEditDue(toInputDate(action.due_date));
    setEditOwner(action.owner);
    setEditing(true);
  }

  async function handleSaveEdit() {
    setSaving(true);
    const ok = await onSaveEdit(action.id, {
      title: editTitle,
      description: editDesc,
      due_date: editDue || null,
      owner: editOwner,
    });
    setSaving(false);
    if (ok) setEditing(false);
  }

  async function handleGenerateComm() {
    setGeneratingComm(true);
    await onGenerateComm(action);
    setGeneratingComm(false);
  }

  const overdue = isOverdue(action);
  const dueThisWeek = isDueThisWeek(action);
  const completed = action.completed;

  return (
    <div
      className={`group rounded border bg-navy-800 px-4 py-3 transition-colors ${
        completed ? "border-navy-700/50" : "border-navy-700"
      }`}
    >
      <div className="flex items-start gap-3">
        {/* Checkbox */}
        <button
          onClick={() => onToggleComplete(action)}
          className={`mt-0.5 flex h-4 w-4 flex-shrink-0 items-center justify-center rounded border transition-colors ${
            completed
              ? "border-green-500 bg-green-500"
              : "border-navy-700 hover:border-amber-500"
          }`}
        >
          {completed && (
            <svg className="h-3 w-3 text-navy-950" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
            </svg>
          )}
        </button>

        {/* Content */}
        <div className="min-w-0 flex-1">
          {editing ? (
            /* ----- Edit mode ----- */
            <div className="space-y-2">
              <input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="block w-full rounded border border-navy-700 bg-navy-900 px-2.5 py-1.5 text-sm text-bone-50 placeholder:text-bone-200/40 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                placeholder="Action title"
              />
              <textarea
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                rows={2}
                className="block w-full rounded border border-navy-700 bg-navy-900 px-2.5 py-1.5 text-sm text-bone-50 placeholder:text-bone-200/40 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                placeholder="Description"
              />
              <div className="flex gap-2">
                <input
                  type="date"
                  value={editDue}
                  onChange={(e) => setEditDue(e.target.value)}
                  className="rounded border border-navy-700 bg-navy-900 px-2.5 py-1.5 text-sm text-bone-50 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
                <select
                  value={editOwner}
                  onChange={(e) => setEditOwner(e.target.value)}
                  className="rounded border border-navy-700 bg-navy-900 px-2.5 py-1.5 text-sm text-bone-50 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
                >
                  {OWNER_OPTIONS.map((o) => (
                    <option key={o} value={o}>{o}</option>
                  ))}
                </select>
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={handleSaveEdit} disabled={saving || !editTitle.trim()}>
                  {saving ? "Saving..." : "Save"}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setEditing(false)} disabled={saving}>
                  Cancel
                </Button>
              </div>
            </div>
          ) : (
            /* ----- Display mode ----- */
            <>
              <div className="flex items-center gap-2">
                {/* Priority dot */}
                {action.priority === "critical" && (
                  <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-red-500" />
                )}
                {action.priority === "important" && (
                  <span className="h-1.5 w-1.5 flex-shrink-0 rounded-full bg-amber-500" />
                )}

                <span
                  className={`text-sm font-medium ${
                    completed ? "text-bone-200/50 line-through" : "text-bone-50"
                  }`}
                >
                  {action.title}
                </span>
              </div>

              {action.description && (
                <p
                  className={`mt-1 line-clamp-2 text-[13px] ${
                    completed ? "text-bone-200/30" : "text-bone-200/70"
                  }`}
                >
                  {action.description}
                </p>
              )}

              {/* Metadata pills */}
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${ACTION_TYPE_COLORS[action.action_type]}`}>
                  {action.action_type.replace(/_/g, " ")}
                </span>
                <span className="rounded bg-navy-700 px-1.5 py-0.5 text-xs text-bone-200">
                  {action.target_audience}
                </span>
                <span className="rounded bg-navy-700 px-1.5 py-0.5 text-xs text-bone-200">
                  {action.owner}
                </span>
                {action.due_date && (
                  <span
                    className={`text-xs ${
                      overdue
                        ? "font-medium text-red-500"
                        : dueThisWeek
                          ? "font-medium text-amber-500"
                          : "text-bone-200/50"
                    }`}
                  >
                    {overdue ? "Overdue: " : ""}
                    {shortDate(action.due_date)}
                  </span>
                )}
              </div>

              {/* Action buttons */}
              <div className="mt-2 flex items-center gap-2 opacity-0 transition-opacity group-hover:opacity-100 max-md:opacity-100">
                {action.action_type === "communication" && action.linked_communication_id && (
                  <a
                    href={`/projects/${action.project_id}/comms`}
                    className="text-xs font-medium text-amber-500 hover:text-amber-600"
                  >
                    View communication &rarr;
                  </a>
                )}
                {action.action_type === "communication" && !action.linked_communication_id && (
                  <button
                    onClick={handleGenerateComm}
                    disabled={generatingComm}
                    className="text-xs font-medium text-amber-500 hover:text-amber-600 disabled:opacity-50"
                  >
                    {generatingComm ? "Generating..." : "Generate now"}
                  </button>
                )}
                <button
                  onClick={startEdit}
                  className="text-xs font-medium text-bone-200/60 hover:text-bone-200"
                >
                  Edit
                </button>
                <button
                  onClick={() => setConfirmDelete(true)}
                  className="text-xs font-medium text-bone-200/60 hover:text-red-500"
                >
                  Delete
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Delete confirmation */}
      {confirmDelete && (
        <div className="mt-3 flex items-center gap-3 border-t border-navy-700 pt-3">
          <p className="text-xs text-bone-200">Delete this action?</p>
          <Button
            size="sm"
            className="bg-red-500 text-bone-50 hover:bg-red-600 active:bg-red-700"
            onClick={() => {
              onDelete(action.id);
              setConfirmDelete(false);
            }}
          >
            Delete
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setConfirmDelete(false)}>
            Cancel
          </Button>
        </div>
      )}
    </div>
  );
}

// ===========================================================================
// AddActionForm
// ===========================================================================

interface AddActionFormProps {
  roleTitles: string[];
  defaultDueDate?: string;
  onAdd: (data: {
    title: string;
    description: string;
    action_type: ActionType;
    target_audience: string;
    owner: string;
    due_date: string | null;
    priority: ActionPriority;
  }) => Promise<boolean>;
  onCancel?: () => void;
}

function AddActionForm({ roleTitles, defaultDueDate, onAdd, onCancel }: AddActionFormProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [actionType, setActionType] = useState<ActionType>("engagement");
  const [audience, setAudience] = useState("All employees");
  const [owner, setOwner] = useState(OWNER_OPTIONS[0]);
  const [dueDate, setDueDate] = useState(defaultDueDate ?? "");
  const [priority, setPriority] = useState<ActionPriority>("important");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit() {
    if (!title.trim()) return;
    setSubmitting(true);
    const ok = await onAdd({
      title: title.trim(),
      description: description.trim(),
      action_type: actionType,
      target_audience: audience,
      owner,
      due_date: dueDate || null,
      priority,
    });
    setSubmitting(false);
    if (ok) {
      setTitle("");
      setDescription("");
      setActionType("engagement");
      setAudience("All employees");
      setOwner(OWNER_OPTIONS[0]);
      setDueDate(defaultDueDate ?? "");
      setPriority("important");
    }
  }

  const inputClass =
    "rounded border border-navy-700 bg-navy-900 px-2.5 py-1.5 text-sm text-bone-50 placeholder:text-bone-200/40 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500";

  return (
    <div className="rounded border border-navy-700 bg-navy-800 p-4">
      <div className="space-y-2">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Action title"
          className={`block w-full ${inputClass}`}
          autoFocus
        />
        <textarea
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Description"
          rows={2}
          className={`block w-full ${inputClass}`}
        />
        <div className="flex flex-wrap gap-2">
          <select value={actionType} onChange={(e) => setActionType(e.target.value as ActionType)} className={inputClass}>
            {ACTION_TYPE_OPTIONS.map((t) => (
              <option key={t} value={t}>{t.replace(/_/g, " ")}</option>
            ))}
          </select>
          <select value={audience} onChange={(e) => setAudience(e.target.value)} className={inputClass}>
            <option value="All employees">All employees</option>
            {roleTitles.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <select value={owner} onChange={(e) => setOwner(e.target.value)} className={inputClass}>
            {OWNER_OPTIONS.map((o) => (
              <option key={o} value={o}>{o}</option>
            ))}
          </select>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className={inputClass}
          />
          <select value={priority} onChange={(e) => setPriority(e.target.value as ActionPriority)} className={inputClass}>
            {PRIORITY_OPTIONS.map((p) => (
              <option key={p} value={p}>{p.replace(/_/g, " ")}</option>
            ))}
          </select>
        </div>
        <div className="flex gap-2">
          <Button size="sm" onClick={handleSubmit} disabled={submitting || !title.trim()}>
            {submitting ? "Adding..." : "Add action"}
          </Button>
          {onCancel && (
            <Button variant="ghost" size="sm" onClick={onCancel} disabled={submitting}>
              Cancel
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
