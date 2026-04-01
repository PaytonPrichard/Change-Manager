import React from "react";
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
} from "@react-pdf/renderer";
import type { Project, OrgRole, PersonaImpact } from "@/types";
import type { ChangeAnalysisResponse } from "@/types/ai";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface ImpactPdfProps {
  project: Project;
  impacts: PersonaImpact[];
  roles: OrgRole[];
  changeAnalysis: ChangeAnalysisResponse;
}

// ---------------------------------------------------------------------------
// Colors
// ---------------------------------------------------------------------------

const C = {
  navy950: "#0a0f1e",
  navy900: "#111827",
  navy800: "#1a2332",
  navy700: "#1f2b3d",
  amber500: "#d4a24e",
  amber600: "#c4922e",
  bone50: "#f5f0e8",
  bone100: "#ebe4d8",
  bone200: "#d9d0c0",
  red: "#c4504a",
  green: "#5a9a6b",
  blue: "#4a7fbf",
  white: "#ffffff",
  gray100: "#f3f4f6",
  gray300: "#d1d5db",
  gray600: "#6b7280",
};

const IMPACT_COLORS: Record<string, string> = {
  high: C.red,
  medium: C.amber500,
  low: C.green,
};

const RESISTANCE_TYPE_LABELS: Record<string, string> = {
  autonomy_loss: "Autonomy Loss",
  skill_threat: "Skill Threat",
  workload_fear: "Workload Fear",
  identity_disruption: "Identity Disruption",
  trust_deficit: "Trust Deficit",
  unclear_benefit: "Unclear Benefit",
};

// ---------------------------------------------------------------------------
// Styles
// ---------------------------------------------------------------------------

const s = StyleSheet.create({
  page: {
    paddingTop: 50,
    paddingBottom: 60,
    paddingHorizontal: 50,
    fontFamily: "Helvetica",
    fontSize: 10,
    color: C.navy950,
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
  // Cover
  coverPage: {
    paddingTop: 180,
    paddingHorizontal: 50,
    paddingBottom: 60,
  },
  coverTitle: {
    fontSize: 28,
    fontFamily: "Helvetica-Bold",
    color: C.navy900,
    marginBottom: 8,
  },
  coverSubtitle: {
    fontSize: 16,
    color: C.amber600,
    marginBottom: 40,
  },
  coverMeta: {
    fontSize: 10,
    color: C.gray600,
    marginBottom: 4,
  },
  // Section headers
  h1: {
    fontSize: 18,
    fontFamily: "Helvetica-Bold",
    color: C.navy900,
    marginBottom: 12,
  },
  h2: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
    color: C.navy900,
    marginBottom: 8,
    marginTop: 14,
  },
  h3: {
    fontSize: 10,
    fontFamily: "Helvetica-Bold",
    color: C.gray600,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 6,
    marginTop: 12,
  },
  paragraph: {
    fontSize: 10,
    lineHeight: 1.5,
    color: C.navy950,
    marginBottom: 8,
  },
  // Badges
  badge: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 3,
    color: C.white,
  },
  // Tables
  tableHeader: {
    flexDirection: "row",
    backgroundColor: C.navy800,
    paddingVertical: 5,
    paddingHorizontal: 6,
  },
  tableHeaderCell: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: C.bone100,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 5,
    paddingHorizontal: 6,
    borderBottomWidth: 0.5,
    borderBottomColor: C.gray300,
  },
  tableCell: {
    fontSize: 9,
    color: C.navy950,
  },
  // Bullet list
  bulletRow: {
    flexDirection: "row",
    marginBottom: 4,
  },
  bullet: {
    width: 12,
    fontSize: 9,
    color: C.amber500,
  },
  bulletText: {
    flex: 1,
    fontSize: 9,
    lineHeight: 1.4,
    color: C.navy950,
  },
  // Key message box
  keyMessageBox: {
    backgroundColor: "#fef9ee",
    borderLeftWidth: 3,
    borderLeftColor: C.amber500,
    padding: 12,
    marginTop: 12,
  },
  // Day in the life columns
  ditlContainer: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  ditlBefore: {
    flex: 1,
    backgroundColor: C.gray100,
    padding: 10,
    borderRadius: 3,
  },
  ditlAfter: {
    flex: 1,
    backgroundColor: C.white,
    padding: 10,
    borderWidth: 1,
    borderColor: C.amber500,
    borderRadius: 3,
  },
  ditlLabel: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    textTransform: "uppercase",
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  ditlText: {
    fontSize: 9,
    lineHeight: 1.5,
    color: C.navy950,
  },
  // TOC
  tocRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 4,
    borderBottomWidth: 0.5,
    borderBottomColor: C.gray300,
  },
});

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function safeJsonParse<T>(value: unknown, fallback: T): T {
  if (typeof value !== "string") return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function Badge({
  label,
  color,
}: {
  label: string;
  color: string;
}) {
  return (
    <Text style={[s.badge, { backgroundColor: color }]}>{label}</Text>
  );
}

function PageFooter() {
  return (
    <View style={s.footer} fixed>
      <Text>Generated by Shift</Text>
      <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
    </View>
  );
}

// ---------------------------------------------------------------------------
// Document
// ---------------------------------------------------------------------------

export function ImpactPdfDocument({
  project,
  impacts,
  roles,
  changeAnalysis,
}: ImpactPdfProps) {
  const roleMap = new Map(roles.map((r) => [r.id, r]));
  const totalHeadcount = roles.reduce((sum, r) => sum + r.headcount, 0);
  const dateGenerated = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Impact / resistance counts
  const impactCounts = { high: 0, medium: 0, low: 0 };
  const resistanceCounts = { high: 0, medium: 0, low: 0 };
  const resistanceTypes: Record<string, number> = {};

  for (const imp of impacts) {
    impactCounts[imp.impact_level]++;
    resistanceCounts[imp.resistance_likelihood]++;
  }
  for (const role of roles) {
    const meta = (role.metadata ?? {}) as Record<string, unknown>;
    const rt = meta.resistance_type as string;
    if (rt) resistanceTypes[rt] = (resistanceTypes[rt] ?? 0) + 1;
  }

  const mostCommonResistance =
    Object.entries(resistanceTypes).sort((a, b) => b[1] - a[1])[0];

  // Sort impacts: high first
  const sortedImpacts = [...impacts].sort((a, b) => {
    const order: Record<string, number> = { high: 0, medium: 1, low: 2 };
    return (order[a.impact_level] ?? 2) - (order[b.impact_level] ?? 2);
  });

  // Executive summary paragraph
  const topRisk = changeAnalysis.key_risks[0];
  const topCategory = changeAnalysis.change_categories
    .sort((a, b) => {
      const sev: Record<string, number> = { high: 0, medium: 1, low: 2 };
      return (sev[a.severity] ?? 2) - (sev[b.severity] ?? 2);
    })[0];

  const summaryParagraph = `This transformation affects ${roles.length} roles representing ${totalHeadcount.toLocaleString()} people. ${impactCounts.high} roles (${total(impactCounts) > 0 ? Math.round((impactCounts.high / total(impactCounts)) * 100) : 0}%) face high impact, and ${resistanceCounts.high} roles (${total(resistanceCounts) > 0 ? Math.round((resistanceCounts.high / total(resistanceCounts)) * 100) : 0}%) are predicted to show high resistance.${topCategory ? ` The most significant change category is "${topCategory.category}" (${topCategory.severity} severity).` : ""}${topRisk ? ` The highest-likelihood risk is: ${topRisk.risk}.` : ""}${mostCommonResistance ? ` The most common resistance pattern is ${RESISTANCE_TYPE_LABELS[mostCommonResistance[0]] ?? mostCommonResistance[0]}, appearing in ${mostCommonResistance[1]} of ${roles.length} roles.` : ""}`;

  return (
    <Document>
      {/* ---- Cover Page ---- */}
      <Page size="A4" style={s.coverPage}>
        <Text style={s.coverTitle}>{project.name}</Text>
        <Text style={s.coverSubtitle}>Persona Impact Assessment</Text>
        <Text style={s.coverMeta}>Generated {dateGenerated}</Text>
        <Text style={s.coverMeta}>{roles.length} roles analyzed</Text>
        <Text style={s.coverMeta}>
          {totalHeadcount.toLocaleString()} people affected
        </Text>
        <PageFooter />
      </Page>

      {/* ---- Executive Summary ---- */}
      <Page size="A4" style={s.page}>
        <Text style={s.h1}>Executive Summary</Text>
        <Text style={s.paragraph}>{summaryParagraph}</Text>

        <Text style={s.h3}>Impact Distribution</Text>
        <View style={{ flexDirection: "row", gap: 16, marginBottom: 8 }}>
          <DistStat label="High" count={impactCounts.high} total={total(impactCounts)} color={C.red} />
          <DistStat label="Medium" count={impactCounts.medium} total={total(impactCounts)} color={C.amber500} />
          <DistStat label="Low" count={impactCounts.low} total={total(impactCounts)} color={C.green} />
        </View>

        <Text style={s.h3}>Resistance Distribution</Text>
        <View style={{ flexDirection: "row", gap: 16, marginBottom: 8 }}>
          <DistStat label="High" count={resistanceCounts.high} total={total(resistanceCounts)} color={C.red} />
          <DistStat label="Medium" count={resistanceCounts.medium} total={total(resistanceCounts)} color={C.amber500} />
          <DistStat label="Low" count={resistanceCounts.low} total={total(resistanceCounts)} color={C.green} />
        </View>

        {changeAnalysis.key_risks.length > 0 && (
          <>
            <Text style={s.h3}>Top Risks</Text>
            {changeAnalysis.key_risks.slice(0, 3).map((risk, i) => (
              <View key={i} style={s.bulletRow}>
                <Text style={s.bullet}>{i + 1}.</Text>
                <Text style={s.bulletText}>
                  {risk.risk} (likelihood: {risk.likelihood}, impact: {risk.impact})
                </Text>
              </View>
            ))}
          </>
        )}

        {mostCommonResistance && (
          <>
            <Text style={s.h3}>Most Common Resistance Type</Text>
            <Text style={s.paragraph}>
              {RESISTANCE_TYPE_LABELS[mostCommonResistance[0]] ?? mostCommonResistance[0]} ({mostCommonResistance[1]} of {roles.length} roles)
            </Text>
          </>
        )}

        <PageFooter />
      </Page>

      {/* ---- Table of Contents ---- */}
      <Page size="A4" style={s.page}>
        <Text style={s.h1}>Table of Contents</Text>
        {sortedImpacts.map((imp) => {
          const role = roleMap.get(imp.role_id);
          return (
            <View key={imp.id} style={s.tocRow}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text style={{ fontSize: 10, color: C.navy950 }}>
                  {role?.title ?? "Unknown"}
                </Text>
                <Text style={{ fontSize: 8, color: C.gray600 }}>
                  {role?.department}
                </Text>
              </View>
              <Badge label={imp.impact_level} color={IMPACT_COLORS[imp.impact_level]} />
            </View>
          );
        })}
        <PageFooter />
      </Page>

      {/* ---- Per-Role Sections ---- */}
      {sortedImpacts.map((imp) => {
        const role = roleMap.get(imp.role_id);
        if (!role) return null;

        const meta = (role.metadata ?? {}) as Record<string, unknown>;
        const resistanceType = (meta.resistance_type as string) ?? "";
        const recommendedApproach =
          (meta.recommended_engagement_approach as string) ?? "";

        const whatChanges = safeJsonParse<{ item: string; description: string; timing: string }[]>(
          imp.what_changes,
          []
        );
        const whatStays = safeJsonParse<{ item: string; description: string }[]>(
          imp.what_stays,
          []
        );
        const timelineNotes = safeJsonParse<{ phase: string; date_range: string; what_happens: string }[]>(
          imp.timeline_notes,
          []
        );

        return (
          <Page key={imp.id} size="A4" style={s.page}>
            {/* Header */}
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
              <View>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                  <Text style={s.h1}>{role.title}</Text>
                  {imp.user_edited && (
                    <Text style={[s.badge, { backgroundColor: C.blue, fontSize: 7 }]}>
                      Reviewed by practitioner
                    </Text>
                  )}
                </View>
                <Text style={{ fontSize: 10, color: C.gray600 }}>
                  {role.department} · {role.headcount} people · {role.level}
                </Text>
              </View>
              <View style={{ flexDirection: "row", gap: 6 }}>
                <Badge label={`${imp.impact_level} impact`} color={IMPACT_COLORS[imp.impact_level]} />
                <Badge label={`${imp.resistance_likelihood} resistance`} color={IMPACT_COLORS[imp.resistance_likelihood]} />
              </View>
            </View>

            {/* Resistance type */}
            {resistanceType && (
              <Text style={{ fontSize: 9, color: C.gray600, marginBottom: 10 }}>
                Resistance type: {RESISTANCE_TYPE_LABELS[resistanceType] ?? resistanceType}
              </Text>
            )}

            {/* Summary */}
            {whatChanges.length > 0 && (
              <Text style={s.paragraph}>
                {whatChanges.slice(0, 3).map((c) => c.item).join(", ")} are among the key changes for this role.
              </Text>
            )}

            {/* What changes table */}
            {whatChanges.length > 0 && (
              <>
                <Text style={s.h3}>What Changes For You</Text>
                <View style={s.tableHeader}>
                  <Text style={[s.tableHeaderCell, { width: "30%" }]}>Item</Text>
                  <Text style={[s.tableHeaderCell, { width: "50%" }]}>Description</Text>
                  <Text style={[s.tableHeaderCell, { width: "20%" }]}>Timing</Text>
                </View>
                {whatChanges.map((item, i) => (
                  <View key={i} style={s.tableRow}>
                    <Text style={[s.tableCell, { width: "30%", fontFamily: "Helvetica-Bold" }]}>{item.item}</Text>
                    <Text style={[s.tableCell, { width: "50%" }]}>{item.description}</Text>
                    <Text style={[s.tableCell, { width: "20%", color: C.gray600 }]}>{item.timing}</Text>
                  </View>
                ))}
              </>
            )}

            {/* What stays the same */}
            {whatStays.length > 0 && (
              <>
                <Text style={s.h3}>What Stays The Same</Text>
                {whatStays.map((item, i) => (
                  <View key={i} style={s.bulletRow}>
                    <Text style={s.bullet}>•</Text>
                    <Text style={s.bulletText}>
                      <Text style={{ fontFamily: "Helvetica-Bold" }}>{item.item}</Text>
                      {item.description ? ` — ${item.description}` : ""}
                    </Text>
                  </View>
                ))}
              </>
            )}

            {/* New tools table */}
            {imp.new_tools.length > 0 && (
              <>
                <Text style={s.h3}>New Tools</Text>
                <View style={s.tableHeader}>
                  <Text style={[s.tableHeaderCell, { width: "35%" }]}>Tool</Text>
                  <Text style={[s.tableHeaderCell, { width: "45%" }]}>Purpose</Text>
                  <Text style={[s.tableHeaderCell, { width: "20%" }]}>Learning Curve</Text>
                </View>
                {imp.new_tools.map((tool, i) => (
                  <View key={i} style={s.tableRow}>
                    <Text style={[s.tableCell, { width: "35%", fontFamily: "Helvetica-Bold" }]}>{tool}</Text>
                    <Text style={[s.tableCell, { width: "45%" }]}>—</Text>
                    <Text style={[s.tableCell, { width: "20%", color: C.gray600 }]}>—</Text>
                  </View>
                ))}
              </>
            )}

            {/* Day in the life */}
            <Text style={s.h3}>A Day In Your Life</Text>
            <View style={s.ditlContainer}>
              <View style={s.ditlBefore}>
                <Text style={[s.ditlLabel, { color: C.gray600 }]}>Before</Text>
                <Text style={[s.ditlText, { color: C.gray600 }]}>
                  Day-in-the-life narrative not stored in current DB schema.
                </Text>
              </View>
              <View style={s.ditlAfter}>
                <Text style={[s.ditlLabel, { color: C.amber600 }]}>After</Text>
                <Text style={s.ditlText}>
                  Day-in-the-life narrative not stored in current DB schema.
                </Text>
              </View>
            </View>

            {/* Training needs */}
            {imp.training_needs.length > 0 && (
              <>
                <Text style={s.h3}>Training Needs</Text>
                <View style={s.tableHeader}>
                  <Text style={[s.tableHeaderCell, { width: "40%" }]}>Skill</Text>
                  <Text style={[s.tableHeaderCell, { width: "30%" }]}>Urgency</Text>
                  <Text style={[s.tableHeaderCell, { width: "30%" }]}>Format</Text>
                </View>
                {imp.training_needs.map((skill, i) => (
                  <View key={i} style={s.tableRow}>
                    <Text style={[s.tableCell, { width: "40%" }]}>{skill}</Text>
                    <Text style={[s.tableCell, { width: "30%", color: C.gray600 }]}>—</Text>
                    <Text style={[s.tableCell, { width: "30%", color: C.gray600 }]}>—</Text>
                  </View>
                ))}
              </>
            )}

            {/* Timeline */}
            {timelineNotes.length > 0 && (
              <>
                <Text style={s.h3}>Timeline</Text>
                {timelineNotes.map((phase, i) => (
                  <View key={i} style={{ marginBottom: 6, paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: C.amber500 }}>
                    <Text style={{ fontSize: 10, fontFamily: "Helvetica-Bold", color: C.navy950 }}>{phase.phase}</Text>
                    <Text style={{ fontSize: 8, color: C.amber600 }}>{phase.date_range}</Text>
                    <Text style={{ fontSize: 9, color: C.navy950, marginTop: 2 }}>{phase.what_happens}</Text>
                  </View>
                ))}
              </>
            )}

            {/* Recommended approach */}
            {recommendedApproach && (
              <>
                <Text style={s.h3}>Recommended Engagement Approach</Text>
                <Text style={s.paragraph}>{recommendedApproach}</Text>
              </>
            )}

            {/* Key message box */}
            {imp.what_changes && (
              <View style={s.keyMessageBox}>
                <Text style={{ fontSize: 8, fontFamily: "Helvetica-Bold", color: C.amber600, marginBottom: 4, textTransform: "uppercase", letterSpacing: 0.5 }}>
                  Key Message
                </Text>
                <Text style={{ fontSize: 10, lineHeight: 1.5, color: C.navy950 }}>
                  {whatChanges[0]?.item
                    ? `The most significant change for ${role.title} is: ${whatChanges[0].item}. ${whatChanges[0].description}`
                    : "Please refer to the detailed sections above for the full picture of how this transformation affects your role."}
                </Text>
              </View>
            )}

            <PageFooter />
          </Page>
        );
      })}
    </Document>
  );
}

// ---------------------------------------------------------------------------
// Small sub-components
// ---------------------------------------------------------------------------

function DistStat({
  label,
  count,
  total: totalCount,
  color,
}: {
  label: string;
  count: number;
  total: number;
  color: string;
}) {
  const pct = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
  return (
    <View style={{ alignItems: "center" }}>
      <Text style={{ fontSize: 18, fontFamily: "Helvetica-Bold", color }}>{count}</Text>
      <Text style={{ fontSize: 8, color: C.gray600 }}>
        {label} ({pct}%)
      </Text>
    </View>
  );
}

function total(counts: Record<string, number>): number {
  return Object.values(counts).reduce((a, b) => a + b, 0);
}
