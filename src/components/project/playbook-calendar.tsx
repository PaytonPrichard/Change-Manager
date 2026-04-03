"use client";

import { useState, useMemo } from "react";
import type { PlaybookAction, ActionType } from "@/types";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface Props {
  actions: PlaybookAction[];
  onToggleComplete: (action: PlaybookAction) => void;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const DOT_COLORS: Record<ActionType, { filled: string; hollow: string }> = {
  communication: { filled: "bg-blue-400", hollow: "border-blue-400" },
  training: { filled: "bg-purple-400", hollow: "border-purple-400" },
  engagement: { filled: "bg-amber-500", hollow: "border-amber-500" },
  manager_action: { filled: "bg-teal-400", hollow: "border-teal-400" },
  milestone_check: { filled: "bg-rose-400", hollow: "border-rose-400" },
};

const PILL_COLORS: Record<ActionType, string> = {
  communication: "bg-blue-500/15 text-blue-400",
  training: "bg-purple-500/15 text-purple-400",
  engagement: "bg-amber-500/15 text-amber-500",
  manager_action: "bg-teal-500/15 text-teal-400",
  milestone_check: "bg-rose-500/15 text-rose-400",
};

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function dateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function shortDate(iso: string | null): string {
  if (!iso) return "\u2014";
  return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function isToday(d: Date): boolean {
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}

function getCalendarDays(year: number, month: number): Date[] {
  // First day of the month
  const first = new Date(year, month, 1);
  // Day of week (0=Sun), shift to Mon=0
  let startDay = first.getDay() - 1;
  if (startDay < 0) startDay = 6;

  // Start from the Monday before (or on) the 1st
  const start = new Date(year, month, 1 - startDay);

  // Generate 6 weeks (42 days) to cover all months
  const days: Date[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(start);
    d.setDate(d.getDate() + i);
    days.push(d);
  }
  return days;
}

function groupActionsByDate(actions: PlaybookAction[]): Map<string, PlaybookAction[]> {
  const map = new Map<string, PlaybookAction[]>();
  for (const action of actions) {
    if (!action.due_date) continue;
    const key = action.due_date.slice(0, 10);
    const list = map.get(key) ?? [];
    list.push(action);
    map.set(key, list);
  }
  return map;
}

function isOverdueDay(dayActions: PlaybookAction[], day: Date): boolean {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  if (day >= now) return false;
  return dayActions.some((a) => !a.completed);
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function PlaybookCalendar({ actions, onToggleComplete }: Props) {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth());
  const [selectedDay, setSelectedDay] = useState<string | null>(null);

  const actionsByDate = useMemo(() => groupActionsByDate(actions), [actions]);
  const calendarDays = useMemo(() => getCalendarDays(year, month), [year, month]);

  const monthLabel = new Date(year, month).toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
  });

  // Month stats
  const monthActions = useMemo(() => {
    return actions.filter((a) => {
      if (!a.due_date) return false;
      const d = new Date(a.due_date);
      return d.getFullYear() === year && d.getMonth() === month;
    });
  }, [actions, year, month]);

  const commCount = monthActions.filter((a) => a.action_type === "communication").length;
  const trainingCount = monthActions.filter((a) => a.action_type === "training").length;
  const completedCount = monthActions.filter((a) => a.completed).length;

  const selectedDayActions = selectedDay ? (actionsByDate.get(selectedDay) ?? []) : [];

  function goBack() {
    if (month === 0) {
      setMonth(11);
      setYear(year - 1);
    } else {
      setMonth(month - 1);
    }
    setSelectedDay(null);
  }

  function goForward() {
    if (month === 11) {
      setMonth(0);
      setYear(year + 1);
    } else {
      setMonth(month + 1);
    }
    setSelectedDay(null);
  }

  function goToday() {
    setYear(now.getFullYear());
    setMonth(now.getMonth());
    setSelectedDay(dateKey(now));
  }

  return (
    <div>
      {/* Summary bar */}
      <div className="mb-4 flex items-center gap-4 rounded border border-navy-700 bg-navy-800 px-4 py-3">
        <span className="text-xs text-bone-200">
          <span className="font-medium text-blue-400">{commCount}</span> communication{commCount !== 1 ? "s" : ""} scheduled
        </span>
        <span className="text-xs text-bone-200">
          <span className="font-medium text-purple-400">{trainingCount}</span> training session{trainingCount !== 1 ? "s" : ""}
        </span>
        <span className="text-xs text-bone-200">
          <span className="font-medium text-bone-50">{completedCount}</span> of{" "}
          <span className="font-medium text-bone-50">{monthActions.length}</span> actions completed
        </span>
      </div>

      {/* Calendar navigation */}
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={goBack}
            className="flex h-7 w-7 items-center justify-center rounded border border-navy-700 text-bone-200 transition-colors hover:bg-navy-800 hover:text-bone-50"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
            </svg>
          </button>
          <span className="min-w-[140px] text-center text-sm font-medium text-bone-50">
            {monthLabel}
          </span>
          <button
            onClick={goForward}
            className="flex h-7 w-7 items-center justify-center rounded border border-navy-700 text-bone-200 transition-colors hover:bg-navy-800 hover:text-bone-50"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="m8.25 4.5 7.5 7.5-7.5 7.5" />
            </svg>
          </button>
        </div>
        <button
          onClick={goToday}
          className="rounded border border-navy-700 px-2.5 py-1 text-xs font-medium text-bone-200 transition-colors hover:bg-navy-800 hover:text-bone-50"
        >
          Today
        </button>
      </div>

      {/* Calendar grid */}
      <div className="rounded border border-navy-700 bg-navy-800 overflow-hidden">
        {/* Day headers */}
        <div className="grid grid-cols-7 border-b border-navy-700">
          {DAY_NAMES.map((name) => (
            <div key={name} className="px-2 py-2 text-center text-xs font-medium text-bone-200/50">
              {name}
            </div>
          ))}
        </div>

        {/* Day cells */}
        <div className="grid grid-cols-7">
          {calendarDays.map((day, idx) => {
            const key = dateKey(day);
            const dayActions = actionsByDate.get(key) ?? [];
            const inMonth = day.getMonth() === month;
            const today = isToday(day);
            const selected = selectedDay === key;
            const overdue = dayActions.length > 0 && isOverdueDay(dayActions, day);

            return (
              <button
                key={idx}
                onClick={() => setSelectedDay(selected ? null : key)}
                className={`relative flex min-h-[72px] flex-col border-b border-r border-navy-700 px-2 py-1.5 text-left transition-colors ${
                  !inMonth
                    ? "bg-navy-800/30"
                    : overdue
                      ? "bg-red-500/5"
                      : selected
                        ? "bg-navy-700"
                        : "bg-navy-800 hover:bg-navy-700/50"
                } ${idx % 7 === 6 ? "border-r-0" : ""}`}
              >
                <span
                  className={`text-xs ${
                    today
                      ? "flex h-5 w-5 items-center justify-center rounded-full bg-amber-500 font-medium text-navy-950"
                      : inMonth
                        ? "font-medium text-bone-200"
                        : "text-bone-200/30"
                  }`}
                >
                  {day.getDate()}
                </span>
                {/* Action dots */}
                {dayActions.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {dayActions.slice(0, 5).map((action) => {
                      const colors = DOT_COLORS[action.action_type];
                      return (
                        <span
                          key={action.id}
                          className={`h-2 w-2 rounded-full ${
                            action.completed
                              ? colors.filled
                              : `border ${colors.hollow} bg-transparent`
                          }`}
                          title={action.title}
                        />
                      );
                    })}
                    {dayActions.length > 5 && (
                      <span className="text-[10px] leading-none text-bone-200/50">
                        +{dayActions.length - 5}
                      </span>
                    )}
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected day detail panel */}
      {selectedDay && selectedDayActions.length > 0 && (
        <div className="mt-4 rounded border border-navy-700 bg-navy-800 p-4">
          <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-bone-200">
            {new Date(selectedDay + "T00:00:00").toLocaleDateString("en-US", {
              weekday: "long",
              month: "long",
              day: "numeric",
            })}
          </h3>
          <div className="space-y-2">
            {selectedDayActions.map((action) => (
              <CompactActionCard
                key={action.id}
                action={action}
                onToggleComplete={onToggleComplete}
              />
            ))}
          </div>
        </div>
      )}

      {selectedDay && selectedDayActions.length === 0 && (
        <div className="mt-4 rounded border border-navy-700 bg-navy-800 px-4 py-6 text-center">
          <p className="text-sm text-bone-200/50">No actions scheduled for this day.</p>
        </div>
      )}
    </div>
  );
}

// ===========================================================================
// CompactActionCard
// ===========================================================================

function CompactActionCard({
  action,
  onToggleComplete,
}: {
  action: PlaybookAction;
  onToggleComplete: (action: PlaybookAction) => void;
}) {
  const completed = action.completed;
  const overdue =
    action.due_date && !completed && new Date(action.due_date) < new Date();

  return (
    <div
      className={`flex items-start gap-3 rounded border px-3 py-2 ${
        completed ? "border-navy-700/50 bg-navy-800/50" : "border-navy-700 bg-navy-900"
      }`}
    >
      {/* Checkbox */}
      <button
        onClick={() => onToggleComplete(action)}
        className={`mt-0.5 flex h-3.5 w-3.5 flex-shrink-0 items-center justify-center rounded border transition-colors ${
          completed
            ? "border-green-500 bg-green-500"
            : "border-navy-700 hover:border-amber-500"
        }`}
      >
        {completed && (
          <svg className="h-2.5 w-2.5 text-navy-950" fill="none" viewBox="0 0 24 24" strokeWidth={3} stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" d="m4.5 12.75 6 6 9-13.5" />
          </svg>
        )}
      </button>

      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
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
        <div className="mt-1 flex flex-wrap items-center gap-1.5">
          <span className={`rounded px-1.5 py-0.5 text-xs font-medium ${PILL_COLORS[action.action_type]}`}>
            {action.action_type.replace(/_/g, " ")}
          </span>
          <span className="rounded bg-navy-700 px-1.5 py-0.5 text-xs text-bone-200">
            {action.target_audience}
          </span>
          <span className="rounded bg-navy-700 px-1.5 py-0.5 text-xs text-bone-200">
            {action.owner}
          </span>
          {overdue && (
            <span className="text-xs font-medium text-red-500">
              Overdue: {shortDate(action.due_date)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
