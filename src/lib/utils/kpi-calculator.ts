// ---------------------------------------------------------------------------
// Transformation KPI calculator
// ---------------------------------------------------------------------------

export interface TransformationKPIs {
  totalHeadcount: number;
  readinessScore: number;
  highRiskCount: number;
  commsCoverage: {
    covered: number;
    total: number;
    percentage: number;
  };
  timelineStatus: {
    daysRemaining: number | null;
    isOverdue: boolean;
    progressPercentage: number;
  };
}

interface KpiRole {
  id: string;
  headcount: number;
}

interface KpiImpact {
  role_id: string;
  impact_level: string;
  resistance_likelihood: string;
}

export function computeKPIs(
  roles: KpiRole[],
  impacts: KpiImpact[],
  commsCount: number,
  timelineStart: string | null,
  timelineEnd: string | null
): TransformationKPIs {
  const totalHeadcount = roles.reduce((s, r) => s + (r.headcount ?? 0), 0);

  // Impact assessment coverage
  const rolesWithImpact = new Set(impacts.map((i) => i.role_id));
  const impactCoverage = roles.length > 0
    ? rolesWithImpact.size / roles.length
    : 0;

  // Training coverage (roles that have impacts = training needs identified)
  const trainingCoverage = impactCoverage; // Same as impact for now

  // Comms coverage: approximate by comparing comms count to role count
  // A proper implementation would check target_audience per comm
  const commsCoveredEstimate = Math.min(commsCount, roles.length);
  const commsCoverageRatio = roles.length > 0
    ? commsCoveredEstimate / roles.length
    : 0;

  // Readiness score
  const readinessScore = Math.round(
    impactCoverage * 40 +
    commsCoverageRatio * 30 +
    trainingCoverage * 30
  );

  // High risk: high impact AND high resistance
  const highRiskCount = impacts.filter(
    (i) => i.impact_level === "high" && i.resistance_likelihood === "high"
  ).length;

  // Timeline
  const timelineStatus = computeTimeline(timelineStart, timelineEnd);

  return {
    totalHeadcount,
    readinessScore,
    highRiskCount,
    commsCoverage: {
      covered: commsCoveredEstimate,
      total: roles.length,
      percentage: roles.length > 0
        ? Math.round((commsCoveredEstimate / roles.length) * 100)
        : 0,
    },
    timelineStatus,
  };
}

function computeTimeline(
  start: string | null,
  end: string | null
): TransformationKPIs["timelineStatus"] {
  if (!start || !end) {
    return { daysRemaining: null, isOverdue: false, progressPercentage: 0 };
  }

  const now = Date.now();
  const startMs = new Date(start).getTime();
  const endMs = new Date(end).getTime();
  const totalDuration = endMs - startMs;

  if (totalDuration <= 0) {
    return { daysRemaining: null, isOverdue: false, progressPercentage: 0 };
  }

  const elapsed = now - startMs;
  const remaining = endMs - now;
  const daysRemaining = Math.ceil(remaining / 86400000);
  const isOverdue = remaining < 0;
  const progressPercentage = Math.min(
    100,
    Math.max(0, Math.round((elapsed / totalDuration) * 100))
  );

  return { daysRemaining, isOverdue, progressPercentage };
}
