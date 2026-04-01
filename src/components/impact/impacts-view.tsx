"use client";

import { useCallback } from "react";
import { StakeholderHeatmap, type HeatmapRole } from "@/components/heatmap/stakeholder-heatmap";
import { ImpactCard, type ImpactCardData } from "./impact-card";
import { ExportDropdown } from "@/components/ui/export-dropdown";
import type { ImpactLevel, ResistanceLikelihood } from "@/types";

// ---------------------------------------------------------------------------
// Props — built by the server page from Supabase data
// ---------------------------------------------------------------------------

export interface ImpactsViewProps {
  projectId: string;
  cards: ImpactCardData[];
  heatmapRoles: HeatmapRole[];
  totalPeople: number;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export function ImpactsView({
  projectId,
  cards,
  heatmapRoles,
  totalPeople,
}: ImpactsViewProps) {
  // Sort cards: high first, then medium, then low
  const sorted = [...cards].sort((a, b) => {
    const order: Record<ImpactLevel, number> = { high: 0, medium: 1, low: 2 };
    return order[a.impactLevel] - order[b.impactLevel];
  });

  const scrollToCard = useCallback((roleId: string) => {
    const el = document.getElementById(`impact-${roleId}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, []);

  // Impact breakdown
  const impactCounts = countBy(cards, "impactLevel");
  const resistanceCounts = countBy(cards, "resistanceLikelihood");

  return (
    <div className="space-y-8">
      {/* Section 1: Summary bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded border border-navy-700 bg-navy-800 px-5 py-4">
        <div className="flex flex-wrap items-center gap-6">
          <Stat label="People affected" value={totalPeople.toLocaleString()} />

          <div className="flex items-center gap-2">
            <span className="text-xs text-bone-200">Impact:</span>
            <LevelBadges counts={impactCounts} />
          </div>

          <div className="flex items-center gap-2">
            <span className="text-xs text-bone-200">Resistance:</span>
            <LevelBadges counts={resistanceCounts} />
          </div>
        </div>

        <ExportDropdown
          options={[
            {
              label: "Full Report (PDF)",
              url: `/api/export/impacts?projectId=${projectId}&format=pdf`,
              filename: "impact-report.pdf",
            },
            {
              label: "Full Report (Word)",
              url: `/api/export/impacts?projectId=${projectId}&format=docx`,
              filename: "impact-report.docx",
            },
            {
              label: "Heat Map Only (PDF)",
              url: `/api/export/heatmap?projectId=${projectId}`,
              filename: "stakeholder-map.pdf",
            },
          ]}
        />
      </div>

      {/* Section 2: Stakeholder heat map */}
      <div>
        <h2 className="mb-4 text-lg font-semibold text-bone-50">
          Stakeholder Risk Matrix
        </h2>
        <div className="rounded border border-navy-700 bg-navy-800 p-5">
          <StakeholderHeatmap
            roles={heatmapRoles}
            onRoleClick={scrollToCard}
          />
        </div>
      </div>

      {/* Section 3: Impact cards */}
      <div>
        <h2 className="mb-4 text-lg font-semibold text-bone-50">
          Impact Assessments ({cards.length})
        </h2>
        <div className="space-y-3">
          {sorted.map((card) => (
            <ImpactCard
              key={card.id}
              data={card}
              projectId={projectId}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function countBy(
  cards: ImpactCardData[],
  field: "impactLevel" | "resistanceLikelihood"
): Record<string, number> {
  const counts: Record<string, number> = { high: 0, medium: 0, low: 0 };
  for (const card of cards) {
    const val = card[field];
    counts[val] = (counts[val] ?? 0) + 1;
  }
  return counts;
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-bone-200">{label}</p>
      <p className="text-lg font-semibold text-bone-50">{value}</p>
    </div>
  );
}

const BADGE_STYLES: Record<string, string> = {
  high: "bg-red-500/15 text-red-500",
  medium: "bg-amber-500/15 text-amber-500",
  low: "bg-green-500/15 text-green-500",
};

function LevelBadges({ counts }: { counts: Record<string, number> }) {
  return (
    <div className="flex gap-1.5">
      {(["high", "medium", "low"] as const).map((level) =>
        counts[level] > 0 ? (
          <span
            key={level}
            className={`rounded px-1.5 py-0.5 text-xs font-medium ${BADGE_STYLES[level]}`}
          >
            {counts[level]} {level}
          </span>
        ) : null
      )}
    </div>
  );
}
