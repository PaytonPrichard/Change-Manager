"use client";

import {
  BarChart,
  Bar,
  PieChart,
  Pie,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";
import type { FieldEditScore, RegenReasonCount } from "@/lib/analytics/edit-patterns";
import type {
  ProjectRow,
  RoleRow,
  ImpactRow,
  TemplateRow,
} from "./page";

// ---------------------------------------------------------------------------
// Colors
// ---------------------------------------------------------------------------

const AMBER = "#d4a24e";
const COLORS = ["#d4a24e", "#5a9a6b", "#c4504a", "#6b8fd4", "#c474b4", "#7bc4a8"];
const RESISTANCE_LABELS: Record<string, string> = {
  autonomy_loss: "Autonomy loss",
  skill_threat: "Skill threat",
  workload_fear: "Workload fear",
  identity_disruption: "Identity disruption",
  trust_deficit: "Trust deficit",
  unclear_benefit: "Unclear benefit",
};
const REASON_LABELS: Record<string, string> = {
  too_generic: "Too generic",
  incorrect_details: "Incorrect details",
  wrong_tone: "Wrong tone",
  missing_information: "Missing info",
  other: "Other",
};

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

interface Props {
  projects: ProjectRow[];
  roles: RoleRow[];
  impacts: ImpactRow[];
  comms: { id: string; project_id: string }[];
  templates: TemplateRow[];
  editedFields: FieldEditScore[];
  regenReasons: RegenReasonCount[];
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function PortfolioAnalytics({
  projects,
  roles,
  impacts,
  comms,
  templates,
  editedFields,
  regenReasons,
}: Props) {
  const totalPeople = roles.reduce((s, r) => s + (r.headcount ?? 0), 0);

  // Change type distribution
  const changeTypeCounts: Record<string, number> = {};
  for (const p of projects) {
    changeTypeCounts[p.change_type] = (changeTypeCounts[p.change_type] ?? 0) + 1;
  }
  const changeTypeData = Object.entries(changeTypeCounts).map(([name, value]) => ({
    name: name.charAt(0).toUpperCase() + name.slice(1),
    value,
  }));

  // Impact distribution
  const impactCounts = { high: 0, medium: 0, low: 0 };
  for (const i of impacts) {
    if (i.impact_level in impactCounts)
      impactCounts[i.impact_level as keyof typeof impactCounts]++;
  }
  const impactData = [
    { name: "High", value: impactCounts.high, fill: "#c4504a" },
    { name: "Medium", value: impactCounts.medium, fill: "#d4a24e" },
    { name: "Low", value: impactCounts.low, fill: "#5a9a6b" },
  ].filter((d) => d.value > 0);

  // Resistance types across all projects
  const resistanceCounts: Record<string, number> = {};
  for (const role of roles) {
    const meta = (role.metadata ?? {}) as Record<string, unknown>;
    const rt = meta.resistance_type as string;
    if (rt) resistanceCounts[rt] = (resistanceCounts[rt] ?? 0) + 1;
  }
  const resistanceData = Object.entries(resistanceCounts)
    .map(([key, count]) => ({
      name: RESISTANCE_LABELS[key] ?? key,
      count,
    }))
    .sort((a, b) => b.count - a.count);

  // Department resistance
  const deptResistance: Record<string, { high: number; total: number }> = {};
  for (const role of roles) {
    const meta = (role.metadata ?? {}) as Record<string, unknown>;
    const rl = meta.resistance_likelihood as string;
    if (!deptResistance[role.department])
      deptResistance[role.department] = { high: 0, total: 0 };
    deptResistance[role.department].total++;
    if (rl === "high") deptResistance[role.department].high++;
  }
  const deptResistanceData = Object.entries(deptResistance)
    .filter(([, v]) => v.total >= 2)
    .map(([dept, v]) => ({
      name: dept,
      rate: Math.round((v.high / v.total) * 100),
    }))
    .sort((a, b) => b.rate - a.rate)
    .slice(0, 8);

  // Org level resistance
  const levelResistance: Record<string, { high: number; total: number }> = {};
  for (const role of roles) {
    const meta = (role.metadata ?? {}) as Record<string, unknown>;
    const rl = meta.resistance_likelihood as string;
    if (!levelResistance[role.level])
      levelResistance[role.level] = { high: 0, total: 0 };
    levelResistance[role.level].total++;
    if (rl === "high") levelResistance[role.level].high++;
  }
  const levelOrder = ["executive", "senior", "middle", "frontline"];
  const levelResistanceData = levelOrder
    .filter((l) => levelResistance[l])
    .map((l) => ({
      name: l.charAt(0).toUpperCase() + l.slice(1),
      rate: Math.round(
        ((levelResistance[l]?.high ?? 0) / (levelResistance[l]?.total ?? 1)) * 100
      ),
    }));

  const isEmpty = projects.length === 0;

  return (
    <div className="space-y-8">
      {/* Section 1: Portfolio overview */}
      <Section title="Your transformation portfolio">
        {isEmpty ? (
          <Empty>Create your first project to see portfolio analytics.</Empty>
        ) : (
          <>
            <div className="mb-6 grid grid-cols-4 gap-4">
              <Stat label="Projects" value={projects.length} />
              <Stat label="Total people impacted" value={totalPeople.toLocaleString()} />
              <Stat label="Communications" value={comms.length} />
              <Stat label="Roles analyzed" value={impacts.length} />
            </div>
            <div className="grid grid-cols-2 gap-6">
              <MiniChart title="Change types">
                {changeTypeData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={180}>
                    <PieChart>
                      <Pie
                        data={changeTypeData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={70}
                        paddingAngle={2}
                      >
                        {changeTypeData.map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip {...tooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <Empty>No data yet</Empty>
                )}
              </MiniChart>
              <MiniChart title="Impact distribution">
                {impactData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={180}>
                    <PieChart>
                      <Pie
                        data={impactData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={40}
                        outerRadius={70}
                        paddingAngle={2}
                      >
                        {impactData.map((d, i) => (
                          <Cell key={i} fill={d.fill} />
                        ))}
                      </Pie>
                      <Tooltip {...tooltipStyle} />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <Empty>No impacts analyzed yet</Empty>
                )}
              </MiniChart>
            </div>
          </>
        )}
      </Section>

      {/* Section 2: Resistance patterns */}
      <Section title="Patterns in resistance">
        {resistanceData.length === 0 ? (
          <Empty>Run analysis on projects to see resistance patterns.</Empty>
        ) : (
          <div className="space-y-6">
            <MiniChart title="Most common resistance types">
              <ResponsiveContainer width="100%" height={200}>
                <BarChart
                  data={resistanceData}
                  layout="vertical"
                  margin={{ left: 110, right: 16 }}
                >
                  <XAxis type="number" stroke="#d9d0c0" fontSize={11} />
                  <YAxis
                    type="category"
                    dataKey="name"
                    stroke="#d9d0c0"
                    fontSize={11}
                    width={106}
                  />
                  <Tooltip {...tooltipStyle} />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                    {resistanceData.map((_, i) => (
                      <Cell key={i} fill={AMBER} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </MiniChart>

            <div className="grid grid-cols-2 gap-6">
              <MiniChart title="High-resistance rate by department">
                {deptResistanceData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={deptResistanceData} margin={{ left: 0, right: 16 }}>
                      <XAxis dataKey="name" stroke="#d9d0c0" fontSize={10} angle={-30} textAnchor="end" height={50} />
                      <YAxis stroke="#d9d0c0" fontSize={11} unit="%" />
                      <Tooltip {...tooltipStyle} formatter={(v) => `${v}%`} />
                      <Bar dataKey="rate" radius={[4, 4, 0, 0]}>
                        {deptResistanceData.map((_, i) => (
                          <Cell key={i} fill={COLORS[i % COLORS.length]} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <Empty>Not enough data</Empty>
                )}
              </MiniChart>
              <MiniChart title="High-resistance rate by org level">
                {levelResistanceData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={200}>
                    <BarChart data={levelResistanceData} margin={{ left: 0, right: 16 }}>
                      <XAxis dataKey="name" stroke="#d9d0c0" fontSize={11} />
                      <YAxis stroke="#d9d0c0" fontSize={11} unit="%" />
                      <Tooltip {...tooltipStyle} formatter={(v) => `${v}%`} />
                      <Bar dataKey="rate" radius={[4, 4, 0, 0]}>
                        {levelResistanceData.map((_, i) => (
                          <Cell key={i} fill={AMBER} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <Empty>Not enough data</Empty>
                )}
              </MiniChart>
            </div>
          </div>
        )}
      </Section>

      {/* Section 3: Output quality */}
      <Section title="Output quality trends">
        <div className="grid grid-cols-2 gap-6">
          <MiniChart title="Most revised fields">
            {editedFields.length > 0 ? (
              <div className="space-y-2">
                {editedFields.slice(0, 6).map((f) => (
                  <div key={f.field_name} className="flex items-center justify-between">
                    <span className="font-mono text-xs text-bone-100">
                      {f.field_name}
                    </span>
                    <div className="flex items-center gap-3 text-xs text-bone-200">
                      <span>{f.edit_count}x</span>
                      <span>{f.avg_magnitude}x mag</span>
                      <span
                        className={`font-medium ${
                          f.composite_score > 5
                            ? "text-red-500"
                            : f.composite_score > 2
                              ? "text-amber-500"
                              : "text-bone-200"
                        }`}
                      >
                        {f.composite_score}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <Empty>No edits recorded yet</Empty>
            )}
          </MiniChart>
          <MiniChart title="Regeneration reasons">
            {regenReasons.length > 0 ? (
              <ResponsiveContainer width="100%" height={180}>
                <BarChart
                  data={regenReasons.map((r) => ({
                    name: REASON_LABELS[r.reason_category] ?? r.reason_category,
                    count: r.count,
                  }))}
                  layout="vertical"
                  margin={{ left: 100, right: 16 }}
                >
                  <XAxis type="number" stroke="#d9d0c0" fontSize={11} />
                  <YAxis type="category" dataKey="name" stroke="#d9d0c0" fontSize={11} width={96} />
                  <Tooltip {...tooltipStyle} />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                    {regenReasons.map((_, i) => (
                      <Cell key={i} fill={AMBER} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <Empty>No regenerations recorded yet</Empty>
            )}
          </MiniChart>
        </div>
      </Section>

      {/* Section 4: Templates */}
      <Section title="Your templates">
        {templates.length === 0 ? (
          <Empty>Save a project as a template to track usage.</Empty>
        ) : (
          <div className="space-y-2">
            {templates.map((t) => (
              <div
                key={t.id}
                className="flex items-center justify-between rounded bg-navy-800/50 px-4 py-2"
              >
                <span className="text-sm text-bone-100">{t.name}</span>
                <span className="text-xs text-bone-200">
                  Used {t.use_count} {t.use_count === 1 ? "time" : "times"}
                </span>
              </div>
            ))}
          </div>
        )}
      </Section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Sub-components
// ---------------------------------------------------------------------------

const tooltipStyle = {
  contentStyle: {
    backgroundColor: "#1a2332",
    border: "1px solid #1f2b3d",
    borderRadius: 4,
    fontSize: 12,
  },
  labelStyle: { color: "#f5f0e8" },
  itemStyle: { color: "#d9d0c0" },
};

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded border border-navy-700 bg-navy-800 p-5">
      <h2 className="mb-4 text-sm font-medium text-bone-50">{title}</h2>
      {children}
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded bg-navy-800/50 px-4 py-3">
      <p className="text-xs text-bone-200">{label}</p>
      <p className="mt-1 text-xl font-semibold text-bone-50">{value}</p>
    </div>
  );
}

function MiniChart({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <p className="mb-3 text-xs font-medium uppercase tracking-wider text-bone-200">
        {title}
      </p>
      {children}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return <p className="py-8 text-center text-sm text-bone-200/50">{children}</p>;
}
