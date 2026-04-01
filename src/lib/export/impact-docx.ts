import {
  Document,
  Packer,
  Paragraph,
  TextRun,
  HeadingLevel,
  Table,
  TableRow,
  TableCell,
  TableOfContents,
  Header,
  Footer,
  PageNumber,
  PageBreak,
  AlignmentType,
  ShadingType,
  WidthType,
  BorderStyle,
  Tab,
  TabStopType,
  TabStopPosition,
} from "docx";
import type { Project, OrgRole, PersonaImpact } from "@/types";
import type { ChangeAnalysisResponse } from "@/types/ai";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const RESISTANCE_TYPE_LABELS: Record<string, string> = {
  autonomy_loss: "Autonomy Loss",
  skill_threat: "Skill Threat",
  workload_fear: "Workload Fear",
  identity_disruption: "Identity Disruption",
  trust_deficit: "Trust Deficit",
  unclear_benefit: "Unclear Benefit",
};

const NAVY = "111827";
const AMBER = "D4A24E";
const WHITE = "FFFFFF";
const GRAY_LIGHT = "F3F4F6";
const GRAY_HEADER = "1A2332";
const RED = "C4504A";
const GREEN = "5A9A6B";

const IMPACT_HEX: Record<string, string> = { high: RED, medium: AMBER, low: GREEN };

const NO_BORDERS = {
  top: { style: BorderStyle.NONE, size: 0, color: WHITE },
  bottom: { style: BorderStyle.NONE, size: 0, color: WHITE },
  left: { style: BorderStyle.NONE, size: 0, color: WHITE },
  right: { style: BorderStyle.NONE, size: 0, color: WHITE },
};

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

function totalCounts(counts: Record<string, number>): number {
  return Object.values(counts).reduce((a, b) => a + b, 0);
}

function pct(n: number, total: number): number {
  return total > 0 ? Math.round((n / total) * 100) : 0;
}

function headerCell(text: string, width?: number): TableCell {
  return new TableCell({
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text,
            bold: true,
            size: 16,
            color: WHITE,
            font: "Helvetica",
          }),
        ],
      }),
    ],
    shading: { type: ShadingType.SOLID, color: GRAY_HEADER },
    ...(width ? { width: { size: width, type: WidthType.PERCENTAGE } } : {}),
  });
}

function dataCell(text: string, width?: number, bold?: boolean): TableCell {
  return new TableCell({
    children: [
      new Paragraph({
        children: [
          new TextRun({
            text,
            size: 18,
            bold: bold ?? false,
            font: "Helvetica",
          }),
        ],
      }),
    ],
    ...(width ? { width: { size: width, type: WidthType.PERCENTAGE } } : {}),
  });
}

function sectionHeading(text: string): Paragraph {
  return new Paragraph({
    text,
    heading: HeadingLevel.HEADING_2,
    spacing: { before: 240, after: 120 },
  });
}

function bodyParagraph(text: string): Paragraph {
  return new Paragraph({
    children: [new TextRun({ text, size: 20, font: "Helvetica" })],
    spacing: { after: 100 },
  });
}

function bulletItem(text: string, bold?: string): Paragraph {
  const children: TextRun[] = [];
  if (bold) {
    children.push(new TextRun({ text: bold, bold: true, size: 20, font: "Helvetica" }));
    children.push(new TextRun({ text: ` — ${text}`, size: 20, font: "Helvetica" }));
  } else {
    children.push(new TextRun({ text, size: 20, font: "Helvetica" }));
  }
  return new Paragraph({ children, bullet: { level: 0 }, spacing: { after: 60 } });
}

// ---------------------------------------------------------------------------
// Main export function
// ---------------------------------------------------------------------------

export async function generateImpactDocx(
  project: Project,
  impacts: PersonaImpact[],
  roles: OrgRole[],
  changeAnalysis: ChangeAnalysisResponse
): Promise<Blob> {
  const roleMap = new Map(roles.map((r) => [r.id, r]));
  const totalHeadcount = roles.reduce((s, r) => s + r.headcount, 0);
  const dateGenerated = new Date().toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  // Counts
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

  const sortedImpacts = [...impacts].sort((a, b) => {
    const order: Record<string, number> = { high: 0, medium: 1, low: 2 };
    return (order[a.impact_level] ?? 2) - (order[b.impact_level] ?? 2);
  });

  // Executive summary text
  const topRisk = changeAnalysis.key_risks[0];
  const topCategory = [...changeAnalysis.change_categories].sort((a, b) => {
    const sev: Record<string, number> = { high: 0, medium: 1, low: 2 };
    return (sev[a.severity] ?? 2) - (sev[b.severity] ?? 2);
  })[0];

  const impTotal = totalCounts(impactCounts);
  const resTotal = totalCounts(resistanceCounts);

  const summaryText = `This transformation affects ${roles.length} roles representing ${totalHeadcount.toLocaleString()} people. ${impactCounts.high} roles (${pct(impactCounts.high, impTotal)}%) face high impact, and ${resistanceCounts.high} roles (${pct(resistanceCounts.high, resTotal)}%) are predicted to show high resistance.${topCategory ? ` The most significant change category is "${topCategory.category}" (${topCategory.severity} severity).` : ""}${topRisk ? ` The highest-likelihood risk is: ${topRisk.risk}.` : ""}${mostCommonResistance ? ` The most common resistance pattern is ${RESISTANCE_TYPE_LABELS[mostCommonResistance[0]] ?? mostCommonResistance[0]}, appearing in ${mostCommonResistance[1]} of ${roles.length} roles.` : ""}`;

  // Build sections per role
  const roleSections = sortedImpacts.flatMap((imp) => {
    const role = roleMap.get(imp.role_id);
    if (!role) return [];

    const meta = (role.metadata ?? {}) as Record<string, unknown>;
    const resistanceType = (meta.resistance_type as string) ?? "";
    const recommendedApproach =
      (meta.recommended_engagement_approach as string) ?? "";

    const whatChanges = safeJsonParse<{ item: string; description: string; timing: string }[]>(imp.what_changes, []);
    const whatStays = safeJsonParse<{ item: string; description: string }[]>(imp.what_stays, []);
    const timelineNotes = safeJsonParse<{ phase: string; date_range: string; what_happens: string }[]>(imp.timeline_notes, []);

    const children: (Paragraph | Table)[] = [];

    // Role heading
    const headingRuns: TextRun[] = [
      new TextRun({ text: role.title, bold: true, size: 28, font: "Helvetica" }),
    ];
    if (imp.user_edited) {
      headingRuns.push(
        new TextRun({ text: "  Reviewed by practitioner", size: 16, color: "4A7FBF", font: "Helvetica" })
      );
    }
    children.push(
      new Paragraph({
        children: headingRuns,
        heading: HeadingLevel.HEADING_1,
        spacing: { before: 0, after: 80 },
      })
    );

    // Meta line
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `${role.department} · ${role.headcount} people · ${role.level}`,
            size: 18,
            color: "6B7280",
            font: "Helvetica",
          }),
        ],
        spacing: { after: 40 },
      })
    );

    // Badges line
    children.push(
      new Paragraph({
        children: [
          new TextRun({
            text: `${imp.impact_level.toUpperCase()} IMPACT`,
            bold: true,
            size: 16,
            color: IMPACT_HEX[imp.impact_level],
            font: "Helvetica",
          }),
          new TextRun({ text: "   ", size: 16 }),
          new TextRun({
            text: `${imp.resistance_likelihood.toUpperCase()} RESISTANCE`,
            bold: true,
            size: 16,
            color: IMPACT_HEX[imp.resistance_likelihood],
            font: "Helvetica",
          }),
          ...(resistanceType
            ? [
                new TextRun({ text: "   ", size: 16 }),
                new TextRun({
                  text: RESISTANCE_TYPE_LABELS[resistanceType] ?? resistanceType,
                  size: 16,
                  color: "6B7280",
                  font: "Helvetica",
                }),
              ]
            : []),
        ],
        spacing: { after: 160 },
      })
    );

    // Summary
    if (whatChanges.length > 0) {
      children.push(
        bodyParagraph(
          `${whatChanges.slice(0, 3).map((c) => c.item).join(", ")} are among the key changes for this role.`
        )
      );
    }

    // What changes table
    if (whatChanges.length > 0) {
      children.push(sectionHeading("What Changes For You"));
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                headerCell("Item", 30),
                headerCell("Description", 50),
                headerCell("Timing", 20),
              ],
            }),
            ...whatChanges.map(
              (item) =>
                new TableRow({
                  children: [
                    dataCell(item.item, 30, true),
                    dataCell(item.description, 50),
                    dataCell(item.timing, 20),
                  ],
                })
            ),
          ],
        })
      );
    }

    // What stays the same
    if (whatStays.length > 0) {
      children.push(sectionHeading("What Stays The Same"));
      for (const item of whatStays) {
        children.push(bulletItem(item.description, item.item));
      }
    }

    // New tools table
    if (imp.new_tools.length > 0) {
      children.push(sectionHeading("New Tools"));
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                headerCell("Tool", 35),
                headerCell("Purpose", 45),
                headerCell("Learning Curve", 20),
              ],
            }),
            ...imp.new_tools.map(
              (tool) =>
                new TableRow({
                  children: [
                    dataCell(tool, 35, true),
                    dataCell("—", 45),
                    dataCell("—", 20),
                  ],
                })
            ),
          ],
        })
      );
    }

    // Day in the life
    children.push(sectionHeading("A Day In Your Life"));
    children.push(
      new Table({
        width: { size: 100, type: WidthType.PERCENTAGE },
        rows: [
          new TableRow({
            children: [
              new TableCell({
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({ text: "BEFORE", bold: true, size: 14, color: "6B7280", font: "Helvetica" }),
                    ],
                    spacing: { after: 60 },
                  }),
                  new Paragraph({
                    children: [
                      new TextRun({ text: "Day-in-the-life narrative not stored in current DB schema.", size: 18, color: "6B7280", font: "Helvetica" }),
                    ],
                  }),
                ],
                width: { size: 50, type: WidthType.PERCENTAGE },
                shading: { type: ShadingType.SOLID, color: GRAY_LIGHT },
                borders: NO_BORDERS,
              }),
              new TableCell({
                children: [
                  new Paragraph({
                    children: [
                      new TextRun({ text: "AFTER", bold: true, size: 14, color: AMBER, font: "Helvetica" }),
                    ],
                    spacing: { after: 60 },
                  }),
                  new Paragraph({
                    children: [
                      new TextRun({ text: "Day-in-the-life narrative not stored in current DB schema.", size: 18, font: "Helvetica" }),
                    ],
                  }),
                ],
                width: { size: 50, type: WidthType.PERCENTAGE },
                borders: NO_BORDERS,
              }),
            ],
          }),
        ],
      })
    );

    // Training needs
    if (imp.training_needs.length > 0) {
      children.push(sectionHeading("Training Needs"));
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: [
            new TableRow({
              children: [
                headerCell("Skill", 40),
                headerCell("Urgency", 30),
                headerCell("Format", 30),
              ],
            }),
            ...imp.training_needs.map(
              (skill) =>
                new TableRow({
                  children: [
                    dataCell(skill, 40),
                    dataCell("—", 30),
                    dataCell("—", 30),
                  ],
                })
            ),
          ],
        })
      );
    }

    // Timeline
    if (timelineNotes.length > 0) {
      children.push(sectionHeading("Timeline"));
      for (const phase of timelineNotes) {
        children.push(
          new Paragraph({
            children: [
              new TextRun({ text: phase.phase, bold: true, size: 20, font: "Helvetica" }),
              new TextRun({ text: `  ${phase.date_range}`, size: 18, color: AMBER, font: "Helvetica" }),
            ],
            spacing: { before: 80, after: 40 },
          })
        );
        children.push(bodyParagraph(phase.what_happens));
      }
    }

    // Recommended approach
    if (recommendedApproach) {
      children.push(sectionHeading("Recommended Engagement Approach"));
      children.push(bodyParagraph(recommendedApproach));
    }

    // Key message box
    const keyMsg = whatChanges[0]
      ? `The most significant change for ${role.title} is: ${whatChanges[0].item}. ${whatChanges[0].description}`
      : "Please refer to the detailed sections above for the full picture of how this transformation affects your role.";

    children.push(
      new Paragraph({
        children: [
          new TextRun({ text: "KEY MESSAGE: ", bold: true, size: 18, color: AMBER, font: "Helvetica" }),
          new TextRun({ text: keyMsg, size: 18, font: "Helvetica" }),
        ],
        spacing: { before: 200, after: 100 },
        shading: { type: ShadingType.SOLID, color: "FEF9EE" },
      })
    );

    return children;
  });

  // Build the document
  const doc = new Document({
    styles: {
      default: {
        document: {
          run: { font: "Helvetica", size: 20 },
        },
        heading1: {
          run: { font: "Helvetica", size: 28, bold: true, color: NAVY },
          paragraph: { spacing: { before: 0, after: 100 } },
        },
        heading2: {
          run: { font: "Helvetica", size: 22, bold: true, color: NAVY },
          paragraph: { spacing: { before: 200, after: 80 } },
        },
      },
    },
    sections: [
      // ---- Title Page ----
      {
        properties: {},
        headers: {
          default: new Header({ children: [] }),
        },
        footers: {
          default: new Footer({
            children: [
              new Paragraph({
                children: [
                  new TextRun({ text: "Generated by Shift", size: 14, color: "6B7280", font: "Helvetica" }),
                  new TextRun({ children: [new Tab()], size: 14 }),
                  new TextRun({ children: [PageNumber.CURRENT], size: 14, color: "6B7280", font: "Helvetica" }),
                ],
                tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
              }),
            ],
          }),
        },
        children: [
          new Paragraph({ spacing: { before: 3000 } }),
          new Paragraph({
            children: [
              new TextRun({ text: project.name, bold: true, size: 56, color: NAVY, font: "Helvetica" }),
            ],
            spacing: { after: 100 },
          }),
          new Paragraph({
            children: [
              new TextRun({ text: "Persona Impact Assessment", size: 32, color: AMBER, font: "Helvetica" }),
            ],
            spacing: { after: 600 },
          }),
          bodyParagraph(`Generated ${dateGenerated}`),
          bodyParagraph(`${roles.length} roles analyzed`),
          bodyParagraph(`${totalHeadcount.toLocaleString()} people affected`),
          new Paragraph({ children: [new PageBreak()] }),

          // ---- Executive Summary ----
          new Paragraph({
            text: "Executive Summary",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 0, after: 200 },
          }),
          bodyParagraph(summaryText),

          new Paragraph({
            children: [
              new TextRun({ text: "IMPACT DISTRIBUTION", bold: true, size: 16, color: "6B7280", font: "Helvetica" }),
            ],
            spacing: { before: 200, after: 60 },
          }),
          bodyParagraph(
            `High: ${impactCounts.high} (${pct(impactCounts.high, impTotal)}%) · Medium: ${impactCounts.medium} (${pct(impactCounts.medium, impTotal)}%) · Low: ${impactCounts.low} (${pct(impactCounts.low, impTotal)}%)`
          ),

          new Paragraph({
            children: [
              new TextRun({ text: "RESISTANCE DISTRIBUTION", bold: true, size: 16, color: "6B7280", font: "Helvetica" }),
            ],
            spacing: { before: 200, after: 60 },
          }),
          bodyParagraph(
            `High: ${resistanceCounts.high} (${pct(resistanceCounts.high, resTotal)}%) · Medium: ${resistanceCounts.medium} (${pct(resistanceCounts.medium, resTotal)}%) · Low: ${resistanceCounts.low} (${pct(resistanceCounts.low, resTotal)}%)`
          ),

          ...(changeAnalysis.key_risks.length > 0
            ? [
                new Paragraph({
                  children: [
                    new TextRun({ text: "TOP RISKS", bold: true, size: 16, color: "6B7280", font: "Helvetica" }),
                  ],
                  spacing: { before: 200, after: 60 },
                }),
                ...changeAnalysis.key_risks.slice(0, 3).map(
                  (risk, i) =>
                    new Paragraph({
                      children: [
                        new TextRun({ text: `${i + 1}. `, bold: true, size: 20, font: "Helvetica" }),
                        new TextRun({ text: `${risk.risk} (likelihood: ${risk.likelihood}, impact: ${risk.impact})`, size: 20, font: "Helvetica" }),
                      ],
                      spacing: { after: 40 },
                    })
                ),
              ]
            : []),

          ...(mostCommonResistance
            ? [
                new Paragraph({
                  children: [
                    new TextRun({ text: "MOST COMMON RESISTANCE TYPE", bold: true, size: 16, color: "6B7280", font: "Helvetica" }),
                  ],
                  spacing: { before: 200, after: 60 },
                }),
                bodyParagraph(
                  `${RESISTANCE_TYPE_LABELS[mostCommonResistance[0]] ?? mostCommonResistance[0]} (${mostCommonResistance[1]} of ${roles.length} roles)`
                ),
              ]
            : []),

          new Paragraph({ children: [new PageBreak()] }),

          // ---- Table of Contents ----
          new Paragraph({
            text: "Table of Contents",
            heading: HeadingLevel.HEADING_1,
            spacing: { before: 0, after: 200 },
          }),
          new TableOfContents("Table of Contents", {
            hyperlink: true,
            headingStyleRange: "1-1",
          }),
          new Paragraph({ children: [new PageBreak()] }),

          // ---- Role Sections ----
          ...roleSections,
        ],
      },
    ],
  });

  return await Packer.toBlob(doc);
}
