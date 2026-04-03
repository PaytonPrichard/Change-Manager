"use client";

import { useState, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import type { PlaybookAction } from "@/types";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface Props {
  projectId: string;
  actions: PlaybookAction[];
  onGenerateComm: (action: PlaybookAction) => void;
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const ROW_HEIGHT = 40;
const LEFT_LABEL_WIDTH = 180;
const DAY_WIDTH = 24;
const CIRCLE_R = 6;
const HEADER_HEIGHT = 32;

/** Canonical audience ordering: leadership first, managers, all, then specific roles. */
const PRIORITY_AUDIENCES = [
  "Executive / Leadership",
  "Department Managers",
  "All employees",
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function toDate(iso: string): Date {
  return new Date(iso + "T00:00:00");
}

function daysBetween(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

function getMonday(d: Date): Date {
  const date = new Date(d);
  const day = date.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  date.setDate(date.getDate() + diff);
  date.setHours(0, 0, 0, 0);
  return date;
}

function shortDate(d: Date): string {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function normalizeAudience(audience: string): string {
  const lower = audience.toLowerCase();
  if (lower.includes("executive") || lower.includes("leadership") || lower.includes("c-suite")) {
    return "Executive / Leadership";
  }
  if (lower.includes("manager") && !lower.includes("change") && !lower.includes("project")) {
    return "Department Managers";
  }
  if (lower === "all employees" || lower === "all" || lower === "everyone") {
    return "All employees";
  }
  return audience;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function CommsSwimlane({ projectId, actions, onGenerateComm }: Props) {
  const router = useRouter();
  const scrollRef = useRef<HTMLDivElement>(null);
  const [tooltip, setTooltip] = useState<{
    x: number;
    y: number;
    action: PlaybookAction;
  } | null>(null);

  // Filter to communication actions with due dates
  const commActions = useMemo(
    () =>
      actions.filter(
        (a) => a.action_type === "communication" && a.due_date
      ),
    [actions]
  );

  // Build audience rows
  const audienceOrder = useMemo(() => {
    const seen = new Set<string>();
    const order: string[] = [];

    // Add priority audiences that have actions
    for (const pa of PRIORITY_AUDIENCES) {
      if (commActions.some((a) => normalizeAudience(a.target_audience) === pa)) {
        order.push(pa);
        seen.add(pa);
      }
    }

    // Add remaining audiences
    for (const a of commActions) {
      const norm = normalizeAudience(a.target_audience);
      if (!seen.has(norm)) {
        order.push(norm);
        seen.add(norm);
      }
    }

    return order;
  }, [commActions]);

  // Timeline bounds
  const { minDate, maxDate, totalDays } = useMemo(() => {
    if (commActions.length === 0) {
      const now = new Date();
      return { minDate: now, maxDate: now, totalDays: 1 };
    }
    const dates = commActions.map((a) => toDate(a.due_date!));
    const min = new Date(Math.min(...dates.map((d) => d.getTime())));
    const max = new Date(Math.max(...dates.map((d) => d.getTime())));
    // Add 7 day padding on each side
    min.setDate(min.getDate() - 7);
    max.setDate(max.getDate() + 7);
    return { minDate: min, maxDate: max, totalDays: daysBetween(min, max) + 1 };
  }, [commActions]);

  // Week markers
  const weekMarkers = useMemo(() => {
    const markers: { x: number; label: string }[] = [];
    const start = getMonday(minDate);
    let current = new Date(start);
    while (current <= maxDate) {
      const dayOffset = daysBetween(minDate, current);
      if (dayOffset >= 0) {
        markers.push({ x: dayOffset * DAY_WIDTH, label: shortDate(current) });
      }
      current.setDate(current.getDate() + 7);
    }
    return markers;
  }, [minDate, maxDate]);

  // Group actions by normalized audience
  const actionsByAudience = useMemo(() => {
    const map = new Map<string, PlaybookAction[]>();
    for (const a of commActions) {
      const norm = normalizeAudience(a.target_audience);
      const list = map.get(norm) ?? [];
      list.push(a);
      map.set(norm, list);
    }
    // Sort each audience's actions by date
    for (const [, list] of map) {
      list.sort((a, b) => a.due_date!.localeCompare(b.due_date!));
    }
    return map;
  }, [commActions]);

  const svgWidth = totalDays * DAY_WIDTH;
  const svgHeight = HEADER_HEIGHT + audienceOrder.length * ROW_HEIGHT;

  function getX(dueDateIso: string): number {
    return daysBetween(minDate, toDate(dueDateIso)) * DAY_WIDTH;
  }

  function getY(audience: string): number {
    const idx = audienceOrder.indexOf(audience);
    return HEADER_HEIGHT + idx * ROW_HEIGHT + ROW_HEIGHT / 2;
  }

  function handleClick(action: PlaybookAction) {
    setTooltip(null);
    if (action.linked_communication_id) {
      router.push(`/projects/${projectId}/comms`);
    } else {
      onGenerateComm(action);
    }
  }

  if (commActions.length === 0) {
    return (
      <div className="mt-6 rounded border border-navy-700 bg-navy-800 px-6 py-8 text-center">
        <p className="text-sm text-bone-200/50">
          No communication actions in the playbook to visualize.
        </p>
      </div>
    );
  }

  return (
    <div className="mt-6">
      <h3 className="mb-3 text-xs font-medium uppercase tracking-wider text-bone-200">
        Communication Cascade
      </h3>

      <div className="rounded border border-navy-700 bg-navy-800">
        <div className="flex">
          {/* Left labels */}
          <div
            className="flex-shrink-0 border-r border-navy-700"
            style={{ width: LEFT_LABEL_WIDTH }}
          >
            {/* Header spacer */}
            <div
              className="border-b border-navy-700"
              style={{ height: HEADER_HEIGHT }}
            />
            {audienceOrder.map((audience, idx) => (
              <div
                key={audience}
                className={`flex items-center border-b border-navy-700 px-3 ${
                  idx % 2 === 0 ? "" : "bg-navy-700/20"
                }`}
                style={{ height: ROW_HEIGHT }}
              >
                <span className="truncate text-xs text-bone-200">
                  {audience}
                </span>
              </div>
            ))}
          </div>

          {/* Scrollable SVG area */}
          <div
            ref={scrollRef}
            className="relative flex-1 overflow-x-auto"
          >
            <svg
              width={svgWidth}
              height={svgHeight}
              className="block"
            >
              {/* Week markers in header */}
              {weekMarkers.map((marker, idx) => (
                <g key={idx}>
                  <line
                    x1={marker.x}
                    y1={0}
                    x2={marker.x}
                    y2={svgHeight}
                    stroke="currentColor"
                    className="text-navy-700"
                    strokeWidth={1}
                    strokeDasharray="2 4"
                  />
                  <text
                    x={marker.x + 4}
                    y={20}
                    className="fill-bone-200/40"
                    fontSize={10}
                    fontFamily="inherit"
                  >
                    {marker.label}
                  </text>
                </g>
              ))}

              {/* Header bottom border */}
              <line
                x1={0}
                y1={HEADER_HEIGHT}
                x2={svgWidth}
                y2={HEADER_HEIGHT}
                stroke="currentColor"
                className="text-navy-700"
                strokeWidth={1}
              />

              {/* Row background stripes and borders */}
              {audienceOrder.map((_, idx) => (
                <g key={idx}>
                  {idx % 2 === 1 && (
                    <rect
                      x={0}
                      y={HEADER_HEIGHT + idx * ROW_HEIGHT}
                      width={svgWidth}
                      height={ROW_HEIGHT}
                      className="fill-navy-700/20"
                    />
                  )}
                  <line
                    x1={0}
                    y1={HEADER_HEIGHT + (idx + 1) * ROW_HEIGHT}
                    x2={svgWidth}
                    y2={HEADER_HEIGHT + (idx + 1) * ROW_HEIGHT}
                    stroke="currentColor"
                    className="text-navy-700"
                    strokeWidth={1}
                  />
                </g>
              ))}

              {/* Connecting lines between sequential comms for each audience */}
              {audienceOrder.map((audience) => {
                const auActions = actionsByAudience.get(audience) ?? [];
                if (auActions.length < 2) return null;
                return auActions.slice(1).map((action, idx) => {
                  const prev = auActions[idx];
                  const x1 = getX(prev.due_date!) + CIRCLE_R;
                  const x2 = getX(action.due_date!) - CIRCLE_R;
                  const y = getY(audience);
                  if (x2 <= x1) return null;
                  return (
                    <line
                      key={`line-${prev.id}-${action.id}`}
                      x1={x1}
                      y1={y}
                      x2={x2}
                      y2={y}
                      stroke="currentColor"
                      className="text-blue-400/40"
                      strokeWidth={1.5}
                    />
                  );
                });
              })}

              {/* Action markers */}
              {commActions.map((action) => {
                const audience = normalizeAudience(action.target_audience);
                const cx = getX(action.due_date!);
                const cy = getY(audience);

                return (
                  <g key={action.id}>
                    {action.completed ? (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={CIRCLE_R}
                        className="cursor-pointer fill-blue-400"
                        onMouseEnter={(e) => {
                          const rect = scrollRef.current?.getBoundingClientRect();
                          setTooltip({
                            x: e.clientX - (rect?.left ?? 0) + LEFT_LABEL_WIDTH,
                            y: cy,
                            action,
                          });
                        }}
                        onMouseLeave={() => setTooltip(null)}
                        onClick={() => handleClick(action)}
                      />
                    ) : (
                      <circle
                        cx={cx}
                        cy={cy}
                        r={CIRCLE_R - 1}
                        fill="transparent"
                        className="cursor-pointer stroke-blue-400"
                        strokeWidth={2}
                        onMouseEnter={(e) => {
                          const rect = scrollRef.current?.getBoundingClientRect();
                          setTooltip({
                            x: e.clientX - (rect?.left ?? 0) + LEFT_LABEL_WIDTH,
                            y: cy,
                            action,
                          });
                        }}
                        onMouseLeave={() => setTooltip(null)}
                        onClick={() => handleClick(action)}
                      />
                    )}
                  </g>
                );
              })}
            </svg>

            {/* Tooltip */}
            {tooltip && (
              <div
                className="pointer-events-none absolute z-10 rounded border border-navy-700 bg-navy-900 px-3 py-2 shadow-lg"
                style={{
                  left: tooltip.x - LEFT_LABEL_WIDTH + 12,
                  top: tooltip.y - 36,
                }}
              >
                <p className="text-xs font-medium text-bone-50">
                  {tooltip.action.title}
                </p>
                <p className="mt-0.5 text-[11px] text-bone-200/60">
                  {new Date(tooltip.action.due_date!).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    year: "numeric",
                  })}
                  {" \u00B7 "}
                  {tooltip.action.completed ? "Sent" : "Pending"}
                </p>
                <p className="mt-0.5 text-[11px] text-blue-400">
                  {tooltip.action.linked_communication_id
                    ? "Click to view"
                    : "Click to generate"}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="mt-3 flex items-center gap-4">
        <div className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-full bg-blue-400" />
          <span className="text-xs text-bone-200/60">Sent</span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-full border-2 border-blue-400" />
          <span className="text-xs text-bone-200/60">Pending</span>
        </div>
        <span className="text-xs text-bone-200/40">
          Communications flow top-down: leadership hears first, then managers, then broader organization.
        </span>
      </div>
    </div>
  );
}
