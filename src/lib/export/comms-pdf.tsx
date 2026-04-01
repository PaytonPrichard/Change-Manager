import React from "react";
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
} from "@react-pdf/renderer";
import type { Communication, Project } from "@/types";
import type { DateValidationResult } from "@/types/ai";

// ---------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------

export interface CommsPdfProps {
  communication: Communication & { _dateValidation?: DateValidationResult };
  project: Project;
}

// ---------------------------------------------------------------------------
// Colors & styles
// ---------------------------------------------------------------------------

const C = {
  navy900: "#111827",
  navy800: "#1a2332",
  amber500: "#d4a24e",
  amber600: "#c4922e",
  white: "#ffffff",
  gray100: "#f3f4f6",
  gray600: "#6b7280",
  yellow: "#fef08a",
  red: "#c4504a",
  green: "#5a9a6b",
};

const COMM_TYPE_LABELS: Record<string, string> = {
  leadership: "Leadership Announcement",
  manager_talking_points: "Manager Talking Points",
  persona_faq: "Persona FAQ",
  timeline: "Timeline Update",
};

const TONE_LABELS: Record<string, string> = {
  formal: "Formal",
  conversational: "Conversational",
  urgent: "Urgent",
};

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
  // Header area
  headerBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 20,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: C.gray100,
  },
  badge: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 3,
    color: C.white,
  },
  metaText: {
    fontSize: 9,
    color: C.gray600,
  },
  // Body
  subject: {
    fontSize: 18,
    fontFamily: "Helvetica-Bold",
    color: C.navy900,
    marginBottom: 16,
  },
  bodyHeading: {
    fontSize: 13,
    fontFamily: "Helvetica-Bold",
    color: C.navy900,
    marginTop: 12,
    marginBottom: 6,
  },
  bodyParagraph: {
    fontSize: 10,
    lineHeight: 1.6,
    color: C.navy900,
    marginBottom: 8,
  },
  bodyBullet: {
    flexDirection: "row",
    marginBottom: 4,
    paddingLeft: 8,
  },
  bulletDot: {
    width: 12,
    fontSize: 10,
    color: C.amber500,
  },
  bulletText: {
    flex: 1,
    fontSize: 10,
    lineHeight: 1.5,
    color: C.navy900,
  },
  // Footer section
  footerSection: {
    marginTop: 24,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: C.gray100,
  },
  sectionLabel: {
    fontSize: 8,
    fontFamily: "Helvetica-Bold",
    color: C.gray600,
    textTransform: "uppercase",
    letterSpacing: 0.8,
    marginBottom: 6,
    marginTop: 14,
  },
  ctaBox: {
    backgroundColor: "#fef9ee",
    borderLeftWidth: 3,
    borderLeftColor: C.amber500,
    padding: 10,
    marginTop: 8,
  },
  footnote: {
    fontSize: 8,
    color: C.gray600,
    marginTop: 12,
    fontStyle: "italic",
  },
  highlightedDate: {
    backgroundColor: C.yellow,
    paddingHorizontal: 2,
  },
});

// ---------------------------------------------------------------------------
// Markdown-like body parser
// ---------------------------------------------------------------------------

interface BodyBlock {
  type: "heading" | "paragraph" | "bullet";
  text: string;
}

function parseBody(body: string): BodyBlock[] {
  const lines = body.split("\n");
  const blocks: BodyBlock[] = [];
  let currentParagraph = "";

  for (const line of lines) {
    const trimmed = line.trim();

    if (!trimmed) {
      if (currentParagraph) {
        blocks.push({ type: "paragraph", text: currentParagraph.trim() });
        currentParagraph = "";
      }
      continue;
    }

    // Markdown heading
    if (/^#{1,3}\s/.test(trimmed)) {
      if (currentParagraph) {
        blocks.push({ type: "paragraph", text: currentParagraph.trim() });
        currentParagraph = "";
      }
      blocks.push({ type: "heading", text: trimmed.replace(/^#{1,3}\s+/, "") });
      continue;
    }

    // Bullet
    if (/^[-*]\s/.test(trimmed)) {
      if (currentParagraph) {
        blocks.push({ type: "paragraph", text: currentParagraph.trim() });
        currentParagraph = "";
      }
      blocks.push({ type: "bullet", text: trimmed.replace(/^[-*]\s+/, "") });
      continue;
    }

    // Numbered list
    if (/^\d+[.)]\s/.test(trimmed)) {
      if (currentParagraph) {
        blocks.push({ type: "paragraph", text: currentParagraph.trim() });
        currentParagraph = "";
      }
      blocks.push({ type: "bullet", text: trimmed.replace(/^\d+[.)]\s+/, "") });
      continue;
    }

    // Regular text — accumulate into paragraph
    currentParagraph += (currentParagraph ? " " : "") + trimmed;
  }

  if (currentParagraph) {
    blocks.push({ type: "paragraph", text: currentParagraph.trim() });
  }

  return blocks;
}

/**
 * Render a text string, replacing **bold** markers with bold TextRuns
 * and highlighting flagged dates in yellow.
 */
function renderText(
  text: string,
  flaggedDates: string[]
): React.ReactElement[] {
  // Split on **bold** markers first
  const boldParts = text.split(/(\*\*[^*]+\*\*)/);
  const elements: React.ReactElement[] = [];

  for (let i = 0; i < boldParts.length; i++) {
    const part = boldParts[i];
    const isBold = part.startsWith("**") && part.endsWith("**");
    const cleanText = isBold ? part.slice(2, -2) : part;

    // Check if any flagged dates appear in this segment
    if (flaggedDates.length > 0) {
      let remaining = cleanText;
      let segIdx = 0;

      for (const date of flaggedDates) {
        const dateIdx = remaining.indexOf(date);
        if (dateIdx !== -1) {
          // Text before the date
          if (dateIdx > 0) {
            elements.push(
              <Text key={`${i}-${segIdx++}`} style={isBold ? { fontFamily: "Helvetica-Bold" } : {}}>
                {remaining.slice(0, dateIdx)}
              </Text>
            );
          }
          // The highlighted date
          elements.push(
            <Text key={`${i}-${segIdx++}`} style={[s.highlightedDate, isBold ? { fontFamily: "Helvetica-Bold" } : {}]}>
              {date}
            </Text>
          );
          remaining = remaining.slice(dateIdx + date.length);
        }
      }
      // Remaining text
      if (remaining) {
        elements.push(
          <Text key={`${i}-${segIdx}`} style={isBold ? { fontFamily: "Helvetica-Bold" } : {}}>
            {remaining}
          </Text>
        );
      }
    } else {
      elements.push(
        <Text key={i} style={isBold ? { fontFamily: "Helvetica-Bold" } : {}}>
          {cleanText}
        </Text>
      );
    }
  }

  return elements;
}

// ---------------------------------------------------------------------------
// Document
// ---------------------------------------------------------------------------

export function CommsPdfDocument({ communication, project }: CommsPdfProps) {
  const dateGenerated = new Date(communication.created_at).toLocaleDateString(
    "en-US",
    { year: "numeric", month: "long", day: "numeric" }
  );

  const blocks = parseBody(communication.body);
  const dateValidation = communication._dateValidation;
  const flaggedDates = dateValidation?.flaggedDates?.map((f) => f.dateFound) ?? [];
  const hasFlaggedDates = flaggedDates.length > 0;

  return (
    <Document>
      <Page size="A4" style={s.page}>
        {/* Header */}
        <View style={s.headerBar}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text style={[s.badge, { backgroundColor: C.navy800 }]}>
              {COMM_TYPE_LABELS[communication.comm_type] ?? communication.comm_type}
            </Text>
            <Text style={[s.badge, { backgroundColor: C.amber600 }]}>
              {TONE_LABELS[communication.tone] ?? communication.tone}
            </Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={s.metaText}>Audience: {communication.target_audience}</Text>
            <Text style={s.metaText}>{dateGenerated}</Text>
          </View>
        </View>

        {/* Subject */}
        <Text style={s.subject}>{communication.subject}</Text>

        {/* Body */}
        {blocks.map((block, i) => {
          if (block.type === "heading") {
            return <Text key={i} style={s.bodyHeading}>{block.text}</Text>;
          }
          if (block.type === "bullet") {
            return (
              <View key={i} style={s.bodyBullet}>
                <Text style={s.bulletDot}>•</Text>
                <Text style={s.bulletText}>{renderText(block.text, flaggedDates)}</Text>
              </View>
            );
          }
          return (
            <Text key={i} style={s.bodyParagraph}>
              {renderText(block.text, flaggedDates)}
            </Text>
          );
        })}

        {/* Flagged dates footnote */}
        {hasFlaggedDates && (
          <Text style={s.footnote}>
            Dates marked in yellow could not be verified against the project
            timeline ({project.timeline_start || "start"} to{" "}
            {project.timeline_end || "end"}). Please review.
          </Text>
        )}

        {/* Footer section */}
        <View style={s.footerSection}>
          {/* Key points */}
          {(communication as unknown as { key_points?: string[] }).key_points &&
            (communication as unknown as { key_points: string[] }).key_points.length > 0 && (
              <>
                <Text style={s.sectionLabel}>Key Points</Text>
                {(communication as unknown as { key_points: string[] }).key_points.map(
                  (point: string, i: number) => (
                    <View key={i} style={s.bodyBullet}>
                      <Text style={s.bulletDot}>{i + 1}.</Text>
                      <Text style={s.bulletText}>{point}</Text>
                    </View>
                  )
                )}
              </>
            )}

          {/* Call to action */}
          {(communication as unknown as { call_to_action?: string }).call_to_action && (
            <>
              <Text style={s.sectionLabel}>Call to Action</Text>
              <View style={s.ctaBox}>
                <Text style={{ fontSize: 10, lineHeight: 1.5, color: C.navy900 }}>
                  {(communication as unknown as { call_to_action: string }).call_to_action}
                </Text>
              </View>
            </>
          )}

          {/* Delivery method */}
          {(communication as unknown as { suggested_delivery_method?: string })
            .suggested_delivery_method && (
            <>
              <Text style={s.sectionLabel}>Suggested Delivery Method</Text>
              <Text style={{ fontSize: 10, fontStyle: "italic", color: C.gray600, lineHeight: 1.5 }}>
                {
                  (communication as unknown as { suggested_delivery_method: string })
                    .suggested_delivery_method
                }
              </Text>
            </>
          )}
        </View>

        {/* Page footer */}
        <View style={s.footer} fixed>
          <Text>Generated by Shift</Text>
          <Text render={({ pageNumber, totalPages }) => `${pageNumber} / ${totalPages}`} />
        </View>
      </Page>
    </Document>
  );
}
