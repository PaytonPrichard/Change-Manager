"use client";

import { useMemo, useState, useRef, useEffect } from "react";
import { useRouter } from "next/navigation";
import * as d3 from "d3";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Role {
  id: string;
  title: string;
  department: string;
  headcount: number;
}

interface Impact {
  role_id: string;
  impact_level: string;
  resistance_likelihood: string;
}

interface RoleMeta {
  resistance_type?: string;
}

interface Props {
  projectId: string;
  roles: (Role & { metadata: Record<string, unknown> | null })[];
  impacts: Impact[];
}

// ---------------------------------------------------------------------------
// Colors
// ---------------------------------------------------------------------------

const IMPACT_COLORS: Record<string, string> = {
  high: "#e24b4a",
  medium: "#ef9f27",
  low: "#5dca85",
};

const RESISTANCE_OPACITY: Record<string, number> = {
  high: 1.0,
  medium: 0.7,
  low: 0.5,
};

const RESISTANCE_LABELS: Record<string, string> = {
  autonomy_loss: "Autonomy Loss",
  skill_threat: "Skill Threat",
  workload_fear: "Workload Fear",
  identity_disruption: "Identity Disruption",
  trust_deficit: "Trust Deficit",
  unclear_benefit: "Unclear Benefit",
};

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function OrgImpactMap({ projectId, roles, impacts }: Props) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(600);
  const [tooltip, setTooltip] = useState<{
    x: number;
    y: number;
    role: TreemapLeaf;
  } | null>(null);

  // Observe container width
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setContainerWidth(entry.contentRect.width);
      }
    });
    observer.observe(el);
    setContainerWidth(el.clientWidth);
    return () => observer.disconnect();
  }, []);

  const impactMap = useMemo(
    () => new Map(impacts.map((i) => [i.role_id, i])),
    [impacts]
  );

  // Build treemap data
  const treeData = useMemo(() => {
    const deptGroups = new Map<string, TreemapLeaf[]>();

    for (const role of roles) {
      const impact = impactMap.get(role.id);
      const meta = (role.metadata ?? {}) as RoleMeta;

      const leaf: TreemapLeaf = {
        id: role.id,
        title: role.title,
        department: role.department,
        headcount: Math.max(role.headcount, 1),
        impactLevel: (impact?.impact_level ?? (meta as Record<string, unknown>).impact_level as string) ?? "low",
        resistanceLikelihood: (impact?.resistance_likelihood ?? (meta as Record<string, unknown>).resistance_likelihood as string) ?? "low",
        resistanceType: (meta.resistance_type as string) ?? "",
      };

      const list = deptGroups.get(role.department) ?? [];
      list.push(leaf);
      deptGroups.set(role.department, list);
    }

    return {
      name: "root",
      children: [...deptGroups.entries()].map(([dept, children]) => ({
        name: dept,
        children,
      })),
    };
  }, [roles, impactMap]);

  // D3 treemap layout — compute once, extract leaves + dept labels
  const HEIGHT = 400;
  type RectNode = { x0: number; y0: number; x1: number; y1: number; data: TreemapLeaf };
  type DeptLabel = { name: string; x: number; y: number; width: number };

  const { layout, deptLabels } = useMemo((): { layout: RectNode[]; deptLabels: DeptLabel[] } => {
    if (treeData.children.length === 0) {
      return { layout: [], deptLabels: [] };
    }

    const hierarchy = d3
      .hierarchy(treeData)
      .sum((d: unknown) => (d as TreemapLeaf).headcount ?? 0)
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

    const treemap = d3.treemap()
      .size([containerWidth, HEIGHT])
      .padding(2)
      .paddingTop(20)
      .round(true);

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const root = treemap(hierarchy as any) as any;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const leaves: RectNode[] = (root.leaves() as any[]).map((l: any) => ({
      x0: l.x0, y0: l.y0, x1: l.x1, y1: l.y1,
      data: l.data as TreemapLeaf,
    }));

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const labels: DeptLabel[] = ((root.children ?? []) as any[]).map((node: any) => ({
      name: node.data.name as string,
      x: node.x0 as number,
      y: node.y0 as number,
      width: (node.x1 as number) - (node.x0 as number),
    }));

    return { layout: leaves, deptLabels: labels };
  }, [treeData, containerWidth]);

  if (impacts.length === 0) {
    return (
      <div className="flex min-h-[400px] items-center justify-center rounded border border-navy-700 bg-navy-800">
        <p className="text-sm text-bone-200/50">Run analysis to see the impact map.</p>
      </div>
    );
  }

  function handleRoleClick(roleId: string) {
    router.push(`/projects/${projectId}/impacts#impact-${roleId}`);
  }

  function handleDeptClick(dept: string) {
    router.push(`/projects/${projectId}/impacts?dept=${encodeURIComponent(dept)}`);
  }

  return (
    <div ref={containerRef} className="relative min-h-[400px]">
      <svg width={containerWidth} height={HEIGHT} className="rounded border border-navy-700">
        <rect width={containerWidth} height={HEIGHT} fill="#111827" rx={4} />

        {/* Department labels */}
        {deptLabels.map((dept) => (
          <text
            key={dept.name}
            x={dept.x + 4}
            y={dept.y + 13}
            fontSize={10}
            fontWeight={600}
            fill="#d9d0c0"
            className="cursor-pointer"
            onClick={() => handleDeptClick(dept.name)}
          >
            {dept.name}
          </text>
        ))}

        {/* Role rectangles */}
        {layout.map((leaf) => {
          const d = leaf.data;
          const w = leaf.x1 - leaf.x0;
          const h = leaf.y1 - leaf.y0;
          const color = IMPACT_COLORS[d.impactLevel] ?? IMPACT_COLORS.low;
          const opacity = RESISTANCE_OPACITY[d.resistanceLikelihood] ?? 0.5;

          return (
            <g
              key={d.id}
              className="cursor-pointer"
              onClick={() => handleRoleClick(d.id)}
              onMouseEnter={(e) => {
                const rect = containerRef.current?.getBoundingClientRect();
                if (rect) {
                  setTooltip({
                    x: e.clientX - rect.left,
                    y: e.clientY - rect.top - 10,
                    role: d,
                  });
                }
              }}
              onMouseMove={(e) => {
                const rect = containerRef.current?.getBoundingClientRect();
                if (rect && tooltip) {
                  setTooltip({
                    ...tooltip,
                    x: e.clientX - rect.left,
                    y: e.clientY - rect.top - 10,
                  });
                }
              }}
              onMouseLeave={() => setTooltip(null)}
            >
              <rect
                x={leaf.x0}
                y={leaf.y0}
                width={w}
                height={h}
                fill={color}
                opacity={opacity}
                rx={2}
              />
              {/* Role title — only show if rectangle is big enough */}
              {w > 50 && h > 28 && (
                <text
                  x={leaf.x0 + 4}
                  y={leaf.y0 + 14}
                  fontSize={10}
                  fill="#ffffff"
                  fontWeight={500}
                >
                  {d.title.length > w / 6 ? d.title.slice(0, Math.floor(w / 6)) + "..." : d.title}
                </text>
              )}
              {/* Headcount */}
              {w > 30 && h > 40 && (
                <text
                  x={leaf.x0 + 4}
                  y={leaf.y0 + 26}
                  fontSize={9}
                  fill="rgba(255,255,255,0.7)"
                >
                  {d.headcount}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      {/* Tooltip */}
      {tooltip && (
        <div
          className="pointer-events-none absolute z-10 w-64 rounded border border-navy-700 bg-navy-900 px-3 py-2.5 shadow-lg"
          style={{ left: tooltip.x, top: tooltip.y, transform: "translate(-50%, -100%)" }}
        >
          <p className="text-sm font-medium text-bone-50">{tooltip.role.title}</p>
          <p className="text-xs text-bone-200">{tooltip.role.department} · {tooltip.role.headcount} people</p>
          <div className="mt-1.5 flex gap-2 text-xs">
            <span style={{ color: IMPACT_COLORS[tooltip.role.impactLevel] }}>
              {tooltip.role.impactLevel} impact
            </span>
            <span className="text-bone-200/60">
              {tooltip.role.resistanceLikelihood} resistance
            </span>
          </div>
          {tooltip.role.resistanceType && (
            <p className="mt-1 text-xs text-bone-200/60">
              {RESISTANCE_LABELS[tooltip.role.resistanceType] ?? tooltip.role.resistanceType}
            </p>
          )}
        </div>
      )}

      {/* Legend */}
      <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-bone-200/60">
        <span className="flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded" style={{ background: IMPACT_COLORS.high }} />High impact</span>
        <span className="flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded" style={{ background: IMPACT_COLORS.medium }} />Medium</span>
        <span className="flex items-center gap-1"><span className="inline-block h-2.5 w-2.5 rounded" style={{ background: IMPACT_COLORS.low }} />Low</span>
        <span className="text-bone-200/30">|</span>
        <span>Opacity = resistance level</span>
        <span>Size = headcount</span>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface TreemapLeaf {
  id: string;
  title: string;
  department: string;
  headcount: number;
  impactLevel: string;
  resistanceLikelihood: string;
  resistanceType: string;
}
