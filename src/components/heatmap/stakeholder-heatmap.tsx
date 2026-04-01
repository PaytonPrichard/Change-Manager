"use client";

import { useState, useMemo } from "react";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface HeatmapRole {
  id: string;
  title: string;
  department: string;
  headcount: number;
  impact_level: "high" | "medium" | "low";
  resistance_likelihood: "high" | "medium" | "low";
  impact_reasoning: string;
  resistance_reasoning: string;
}

interface Props {
  roles: HeatmapRole[];
  onRoleClick?: (roleId: string) => void;
}

// ---------------------------------------------------------------------------
// Layout constants
// ---------------------------------------------------------------------------

const MARGIN = { top: 24, right: 24, bottom: 44, left: 56 };
const WIDTH = 720;
const HEIGHT = 420;
const INNER_W = WIDTH - MARGIN.left - MARGIN.right;
const INNER_H = HEIGHT - MARGIN.top - MARGIN.bottom;

const LEVEL_POS: Record<string, number> = { low: 0.17, medium: 0.5, high: 0.83 };

// Consistent department colors
const DEPT_COLORS = [
  "#d4a24e", "#5a9a6b", "#c4504a", "#6b8fd4", "#c474b4",
  "#7bc4a8", "#d4886b", "#8b7bd4", "#a8c45a", "#d4c06b",
];

function getDeptColor(dept: string, departments: string[]): string {
  const idx = departments.indexOf(dept);
  return DEPT_COLORS[idx % DEPT_COLORS.length];
}

function headcountToRadius(headcount: number, maxHeadcount: number): number {
  const minR = 12;
  const maxR = 36;
  return minR + (headcount / Math.max(maxHeadcount, 1)) * (maxR - minR);
}

function firstSentence(text: string): string {
  if (!text) return "";
  const end = text.search(/[.!?]/);
  if (end === -1) return text.length > 100 ? text.slice(0, 100) + "..." : text;
  return text.slice(0, end + 1);
}

// ---------------------------------------------------------------------------
// Quadrant labels
// ---------------------------------------------------------------------------

const QUADRANTS = [
  { label: "Monitor", x: 0, y: 1, color: "rgba(90,154,107,0.06)" },
  { label: "Inform", x: 1, y: 1, color: "rgba(212,162,78,0.06)" },
  { label: "Address", x: 0, y: 0, color: "rgba(212,162,78,0.08)" },
  { label: "Priority", x: 1, y: 0, color: "rgba(196,80,74,0.08)" },
];

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function StakeholderHeatmap({ roles, onRoleClick }: Props) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });

  const departments = useMemo(
    () => [...new Set(roles.map((r) => r.department))].sort(),
    [roles]
  );

  const maxHeadcount = useMemo(
    () => Math.max(...roles.map((r) => r.headcount), 1),
    [roles]
  );

  const hoveredRole = roles.find((r) => r.id === hoveredId);

  // Add jitter to prevent perfect overlap
  const positions = useMemo(() => {
    const seen = new Map<string, number>();
    return roles.map((role) => {
      const baseX = LEVEL_POS[role.impact_level];
      const baseY = 1 - LEVEL_POS[role.resistance_likelihood];
      const key = `${role.impact_level}-${role.resistance_likelihood}`;
      const count = seen.get(key) ?? 0;
      seen.set(key, count + 1);
      const jitterX = (count % 3 - 1) * 0.06;
      const jitterY = (Math.floor(count / 3) % 3 - 1) * 0.06;
      return {
        ...role,
        cx: MARGIN.left + (baseX + jitterX) * INNER_W,
        cy: MARGIN.top + (baseY + jitterY) * INNER_H,
      };
    });
  }, [roles]);

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        className="w-full"
        style={{ maxWidth: WIDTH }}
      >
        {/* Quadrant backgrounds */}
        {QUADRANTS.map((q) => (
          <g key={q.label}>
            <rect
              x={MARGIN.left + q.x * (INNER_W / 2)}
              y={MARGIN.top + q.y * (INNER_H / 2)}
              width={INNER_W / 2}
              height={INNER_H / 2}
              fill={q.color}
            />
            <text
              x={MARGIN.left + q.x * (INNER_W / 2) + INNER_W / 4}
              y={MARGIN.top + q.y * (INNER_H / 2) + INNER_H / 4}
              textAnchor="middle"
              dominantBaseline="middle"
              className="fill-bone-200/20 text-xs font-semibold uppercase tracking-widest"
              style={{ fontSize: 11 }}
            >
              {q.label}
            </text>
          </g>
        ))}

        {/* Grid lines */}
        <line
          x1={MARGIN.left + INNER_W / 2}
          y1={MARGIN.top}
          x2={MARGIN.left + INNER_W / 2}
          y2={MARGIN.top + INNER_H}
          stroke="var(--color-navy-700)"
          strokeDasharray="4 4"
        />
        <line
          x1={MARGIN.left}
          y1={MARGIN.top + INNER_H / 2}
          x2={MARGIN.left + INNER_W}
          y2={MARGIN.top + INNER_H / 2}
          stroke="var(--color-navy-700)"
          strokeDasharray="4 4"
        />

        {/* Border */}
        <rect
          x={MARGIN.left}
          y={MARGIN.top}
          width={INNER_W}
          height={INNER_H}
          fill="none"
          stroke="var(--color-navy-700)"
          strokeWidth={1}
        />

        {/* X axis label */}
        <text
          x={MARGIN.left + INNER_W / 2}
          y={HEIGHT - 4}
          textAnchor="middle"
          className="fill-bone-200 text-xs"
          style={{ fontSize: 11 }}
        >
          Impact Level →
        </text>
        {/* X axis ticks */}
        {(["Low", "Medium", "High"] as const).map((label, i) => (
          <text
            key={label}
            x={MARGIN.left + [0.17, 0.5, 0.83][i] * INNER_W}
            y={MARGIN.top + INNER_H + 16}
            textAnchor="middle"
            className="fill-bone-200/60"
            style={{ fontSize: 10 }}
          >
            {label}
          </text>
        ))}

        {/* Y axis label */}
        <text
          x={12}
          y={MARGIN.top + INNER_H / 2}
          textAnchor="middle"
          dominantBaseline="middle"
          transform={`rotate(-90, 12, ${MARGIN.top + INNER_H / 2})`}
          className="fill-bone-200 text-xs"
          style={{ fontSize: 11 }}
        >
          Resistance →
        </text>
        {/* Y axis ticks */}
        {(["High", "Medium", "Low"] as const).map((label, i) => (
          <text
            key={label}
            x={MARGIN.left - 8}
            y={MARGIN.top + [0.17, 0.5, 0.83][i] * INNER_H}
            textAnchor="end"
            dominantBaseline="middle"
            className="fill-bone-200/60"
            style={{ fontSize: 10 }}
          >
            {label}
          </text>
        ))}

        {/* Role circles */}
        {positions.map((role) => {
          const r = headcountToRadius(role.headcount, maxHeadcount);
          const color = getDeptColor(role.department, departments);
          const isHovered = hoveredId === role.id;

          return (
            <circle
              key={role.id}
              cx={role.cx}
              cy={role.cy}
              r={r}
              fill={color}
              fillOpacity={isHovered ? 0.95 : 0.7}
              stroke={isHovered ? "var(--color-bone-50)" : color}
              strokeWidth={isHovered ? 2 : 1}
              className="cursor-pointer transition-all duration-150"
              onMouseEnter={(e) => {
                setHoveredId(role.id);
                const svg = e.currentTarget.ownerSVGElement;
                if (svg) {
                  const rect = svg.getBoundingClientRect();
                  const scaleX = rect.width / WIDTH;
                  const scaleY = rect.height / HEIGHT;
                  setTooltipPos({
                    x: role.cx * scaleX,
                    y: role.cy * scaleY - r * scaleY - 8,
                  });
                }
              }}
              onMouseLeave={() => setHoveredId(null)}
              onClick={() => onRoleClick?.(role.id)}
            />
          );
        })}
      </svg>

      {/* Tooltip */}
      {hoveredRole && (
        <div
          className="pointer-events-none absolute z-10 w-64 rounded border border-navy-700 bg-navy-900 px-3 py-2.5 shadow-lg"
          style={{
            left: tooltipPos.x,
            top: tooltipPos.y,
            transform: "translate(-50%, -100%)",
          }}
        >
          <p className="text-sm font-medium text-bone-50">
            {hoveredRole.title}
          </p>
          <p className="text-xs text-bone-200">
            {hoveredRole.department} · {hoveredRole.headcount} people
          </p>
          {hoveredRole.impact_reasoning && (
            <p className="mt-1.5 text-xs text-bone-200/80">
              {firstSentence(hoveredRole.impact_reasoning)}
            </p>
          )}
          {hoveredRole.resistance_reasoning && (
            <p className="mt-1 text-xs text-bone-200/80">
              {firstSentence(hoveredRole.resistance_reasoning)}
            </p>
          )}
        </div>
      )}

      {/* Legend */}
      <div className="mt-3 flex flex-wrap gap-3">
        {departments.map((dept) => (
          <div key={dept} className="flex items-center gap-1.5">
            <div
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: getDeptColor(dept, departments) }}
            />
            <span className="text-xs text-bone-200">{dept}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
