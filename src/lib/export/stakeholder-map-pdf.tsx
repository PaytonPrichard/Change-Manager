import React from "react";
import {
  Document,
  Page,
  Text,
  View,
  Svg,
  Rect,
  Circle,
  Line,
  StyleSheet,
} from "@react-pdf/renderer";
import type { OrgRole, PersonaImpact, ImpactLevel, ResistanceLikelihood } from "@/types";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface StakeholderMapPdfProps {
  roles: OrgRole[];
  impacts: PersonaImpact[];
  projectName?: string;
}

// ---------------------------------------------------------------------------
// Colors
// ---------------------------------------------------------------------------

const C = {
  navy900: "#111827",
  navy800: "#1a2332",
  navy700: "#1f2b3d",
  amber500: "#d4a24e",
  amber600: "#c4922e",
  white: "#ffffff",
  gray100: "#f3f4f6",
  gray300: "#d1d5db",
  gray600: "#6b7280",
  red: "#c4504a",
  green: "#5a9a6b",
};

const DEPT_COLORS = [
  "#d4a24e", "#5a9a6b", "#c4504a", "#6b8fd4", "#c474b4",
  "#7bc4a8", "#d4886b", "#8b7bd4", "#a8c45a", "#d4c06b",
];

const IMPACT_LABELS: Record<string, string> = { high: "High", medium: "Medium", low: "Low" };

const s = StyleSheet.create({
  page: {
    paddingTop: 50,
    paddingBottom: 60,
    paddingHorizontal: 50,
    fontFamily: "Helvetica",
    fontSize: 10,
    color: C.navy900,
  },
  footer: {
    position: "absolute",
    bottom: 30,
    left: 50,
    right: 50,
    flexDirection: "row",
    justifyContent: "space-between",
    fontSize: 8,
    color: C.gray600,
  },
  title: {
    fontSize: 18,
    fontFamily: "Helvetica-Bold",
    color: C.navy900,
    marginBottom: 16,
  },
  // Table
  tableHeader: {
    flexDirection: "row",
    backgroundColor: C.navy800,
    paddingVertical: 5,
    paddingHorizontal: 4,
  },
  tableHeaderCell: {
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
    color: C.white,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 4,
    paddingHorizontal: 4,
    borderBottomWidth: 0.5,
    borderBottomColor: C.gray300,
  },
  tableCell: {
    fontSize: 8,
    color: C.navy900,
  },
  badge: {
    fontSize: 7,
    fontFamily: "Helvetica-Bold",
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 2,
    color: C.white,
  },
});

// ---------------------------------------------------------------------------
// Chart constants
// ---------------------------------------------------------------------------

const CHART_W = 460;
const CHART_H = 300;
const M = { top: 20, right: 20, bottom: 30, left: 40 };
const IW = CHART_W - M.left - M.right;
const IH = CHART_H - M.top - M.bottom;

const LEVEL_POS: Record<string, number> = { low: 0.17, medium: 0.5, high: 0.83 };

// Quadrant background colors (very subtle)
const QUADS = [
  { label: "Monitor", x: 0, y: 1, fill: "#e8f5e9" },
  { label: "Inform", x: 1, y: 1, fill: "#fff8e1" },
  { label: "Address", x: 0, y: 0, fill: "#fff3e0" },
  { label: "Priority", x: 1, y: 0, fill: "#ffebee" },
];

function getQuadrant(impact: ImpactLevel, resistance: ResistanceLikelihood): string {
  const highImpact = impact === "high" || impact === "medium";
  const highResistance = resistance === "high" || resistance === "medium";
  if (!highImpact && !highResistance) return "Monitor";
  if (highImpact && !highResistance) return "Inform";
  if (!highImpact && highResistance) return "Address";
  return "Priority";
}

// ---------------------------------------------------------------------------
// Document
// ---------------------------------------------------------------------------

export function StakeholderMapPdfDocument({
  roles,
  impacts,
  projectName,
}: StakeholderMapPdfProps) {
  const impactMap = new Map(impacts.map((i) => [i.role_id, i]));
  const departments = [...new Set(roles.map((r) => r.department))].sort();
  const maxHeadcount = Math.max(...roles.map((r) => r.headcount), 1);

  // Build plot data
  const plotRoles = roles
    .map((role) => {
      const imp = impactMap.get(role.id);
      const meta = (role.metadata ?? {}) as Record<string, unknown>;
      const impactLevel = (imp?.impact_level ?? meta.impact_level ?? "low") as ImpactLevel;
      const resistanceLikelihood = (imp?.resistance_likelihood ?? meta.resistance_likelihood ?? "low") as ResistanceLikelihood;
      const deptIdx = departments.indexOf(role.department);

      return {
        id: role.id,
        title: role.title,
        department: role.department,
        headcount: role.headcount,
        impactLevel,
        resistanceLikelihood,
        color: DEPT_COLORS[deptIdx % DEPT_COLORS.length],
        quadrant: getQuadrant(impactLevel, resistanceLikelihood),
      };
    })
    .filter((r) => r.impactLevel);

  // Jitter to prevent overlap
  const seen = new Map<string, number>();
  const positions = plotRoles.map((role) => {
    const baseX = LEVEL_POS[role.impactLevel] ?? 0.5;
    const baseY = 1 - (LEVEL_POS[role.resistanceLikelihood] ?? 0.5);
    const key = `${role.impactLevel}-${role.resistanceLikelihood}`;
    const count = seen.get(key) ?? 0;
    seen.set(key, count + 1);
    const jitterX = (count % 3 - 1) * 0.06;
    const jitterY = (Math.floor(count / 3) % 3 - 1) * 0.06;
    const cx = M.left + (baseX + jitterX) * IW;
    const cy = M.top + (baseY + jitterY) * IH;
    const radius = 6 + (role.headcount / maxHeadcount) * 14;
    return { ...role, cx, cy, radius };
  });

  return (
    <Document>
      <Page size="A4" style={s.page}>
        <Text style={s.title}>
          Stakeholder Risk Matrix{projectName ? ` — ${projectName}` : ""}
        </Text>

        {/* Chart */}
        <Svg viewBox={`0 0 ${CHART_W} ${CHART_H}`} style={{ width: CHART_W, height: CHART_H }}>
          {/* Quadrant backgrounds */}
          {QUADS.map((q) => (
            <Rect
              key={q.label}
              x={M.left + q.x * (IW / 2)}
              y={M.top + q.y * (IH / 2)}
              width={IW / 2}
              height={IH / 2}
              fill={q.fill}
            />
          ))}

          {/* Quadrant labels */}
          {QUADS.map((q) => (
            <Text
              key={`label-${q.label}`}
              x={M.left + q.x * (IW / 2) + IW / 4}
              y={M.top + q.y * (IH / 2) + IH / 4 + 4}
              style={{ fontSize: 9, fill: C.gray600, textAnchor: "middle" }}
            >
              {q.label}
            </Text>
          ))}

          {/* Grid lines */}
          <Line
            x1={M.left + IW / 2}
            y1={M.top}
            x2={M.left + IW / 2}
            y2={M.top + IH}
            stroke={C.gray300}
            strokeDasharray="3 3"
          />
          <Line
            x1={M.left}
            y1={M.top + IH / 2}
            x2={M.left + IW}
            y2={M.top + IH / 2}
            stroke={C.gray300}
            strokeDasharray="3 3"
          />

          {/* Border */}
          <Rect x={M.left} y={M.top} width={IW} height={IH} fill="none" stroke={C.gray300} />

          {/* Axis labels */}
          <Text x={M.left + IW / 2} y={CHART_H - 4} style={{ fontSize: 8, fill: C.gray600, textAnchor: "middle" }}>
            Impact Level →
          </Text>
          <Text x={8} y={M.top + IH / 2} style={{ fontSize: 8, fill: C.gray600, textAnchor: "middle" }} transform={`rotate(-90, 8, ${M.top + IH / 2})`}>
            Resistance →
          </Text>

          {/* Tick labels */}
          {(["Low", "Medium", "High"] as const).map((label, i) => (
            <Text
              key={`xtick-${label}`}
              x={M.left + [0.17, 0.5, 0.83][i] * IW}
              y={M.top + IH + 14}
              style={{ fontSize: 7, fill: C.gray600, textAnchor: "middle" }}
            >
              {label}
            </Text>
          ))}
          {(["High", "Medium", "Low"] as const).map((label, i) => (
            <Text
              key={`ytick-${label}`}
              x={M.left - 6}
              y={M.top + [0.17, 0.5, 0.83][i] * IH + 3}
              style={{ fontSize: 7, fill: C.gray600, textAnchor: "end" }}
            >
              {label}
            </Text>
          ))}

          {/* Role circles */}
          {positions.map((role) => (
            <Circle
              key={role.id}
              cx={role.cx}
              cy={role.cy}
              r={role.radius}
              fill={role.color}
              opacity={0.75}
            />
          ))}
        </Svg>

        {/* Legend */}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 12, marginTop: 10, marginBottom: 16 }}>
          {departments.map((dept, i) => (
            <View key={dept} style={{ flexDirection: "row", alignItems: "center", gap: 4 }}>
              <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: DEPT_COLORS[i % DEPT_COLORS.length] }} />
              <Text style={{ fontSize: 8, color: C.gray600 }}>{dept}</Text>
            </View>
          ))}
        </View>

        {/* Summary table */}
        <View style={s.tableHeader}>
          <Text style={[s.tableHeaderCell, { width: "25%" }]}>Role</Text>
          <Text style={[s.tableHeaderCell, { width: "20%" }]}>Department</Text>
          <Text style={[s.tableHeaderCell, { width: "15%", textAlign: "right" }]}>Headcount</Text>
          <Text style={[s.tableHeaderCell, { width: "13%" }]}>Impact</Text>
          <Text style={[s.tableHeaderCell, { width: "13%" }]}>Resistance</Text>
          <Text style={[s.tableHeaderCell, { width: "14%" }]}>Quadrant</Text>
        </View>
        {positions.map((role) => (
          <View key={role.id} style={s.tableRow}>
            <Text style={[s.tableCell, { width: "25%", fontFamily: "Helvetica-Bold" }]}>{role.title}</Text>
            <Text style={[s.tableCell, { width: "20%" }]}>{role.department}</Text>
            <Text style={[s.tableCell, { width: "15%", textAlign: "right" }]}>{role.headcount}</Text>
            <Text style={[s.tableCell, { width: "13%", color: IMPACT_LABELS[role.impactLevel] === "High" ? C.red : role.impactLevel === "medium" ? C.amber500 : C.green }]}>
              {IMPACT_LABELS[role.impactLevel]}
            </Text>
            <Text style={[s.tableCell, { width: "13%", color: role.resistanceLikelihood === "high" ? C.red : role.resistanceLikelihood === "medium" ? C.amber500 : C.green }]}>
              {IMPACT_LABELS[role.resistanceLikelihood]}
            </Text>
            <Text style={[s.tableCell, { width: "14%", fontFamily: "Helvetica-Bold" }]}>{role.quadrant}</Text>
          </View>
        ))}

        {/* Page footer */}
        <View style={s.footer} fixed>
          <Text>Generated by Shift</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
