"use client";

import { useState, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";

interface Props {
  projectId: string;
  roles: { id: string; title: string }[];
  commsAudiences: string[];
  analysisComplete: boolean;
  onRerunAnalysis: () => void;
  analysisRunning: boolean;
}

export function QuickActions({
  projectId,
  roles,
  commsAudiences,
  analysisComplete,
  onRerunAnalysis,
  analysisRunning,
}: Props) {
  const { showToast } = useToast();
  const [generating, setGenerating] = useState(false);
  const [genProgress, setGenProgress] = useState("");
  const [exporting, setExporting] = useState(false);

  // Identify roles that don't have any communication targeting them
  const uncoveredRoles = useMemo(() => {
    const audienceSet = new Set(commsAudiences.map((a) => a.toLowerCase()));
    return roles.filter(
      (r) =>
        !audienceSet.has(r.title.toLowerCase()) &&
        !audienceSet.has("all employees")
    );
  }, [roles, commsAudiences]);

  async function handleGenerateAll() {
    if (uncoveredRoles.length === 0) return;
    setGenerating(true);

    for (let i = 0; i < uncoveredRoles.length; i++) {
      const role = uncoveredRoles[i];
      setGenProgress(`${i + 1}/${uncoveredRoles.length}: ${role.title}`);

      try {
        await fetch("/api/ai/generate-comms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId,
            commType: "persona_faq",
            targetAudience: role.title,
            tone: "conversational",
            roleId: role.id,
          }),
        });
      } catch {
        // Continue with remaining
      }
    }

    setGenerating(false);
    setGenProgress("");
    showToast(`Generated ${uncoveredRoles.length} communications.`);
  }

  async function handleExport() {
    setExporting(true);
    try {
      const res = await fetch(`/api/export/impacts?projectId=${projectId}&format=pdf`);
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "impact-report.pdf";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      showToast("Export failed.", "error");
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="rounded border border-navy-700 bg-navy-800 p-4">
      <h3 className="mb-3 text-sm font-medium text-bone-50">Quick Actions</h3>
      <div className="space-y-3">
        {/* Generate missing comms */}
        {analysisComplete && uncoveredRoles.length > 0 && (
          <div className="rounded bg-navy-800/50 px-3 py-2.5">
            <p className="text-xs text-bone-200">
              {uncoveredRoles.length} {uncoveredRoles.length === 1 ? "role has" : "roles have"} no tailored communications.
            </p>
            <Button
              variant="secondary"
              size="sm"
              className="mt-2"
              onClick={handleGenerateAll}
              disabled={generating}
            >
              {generating ? genProgress || "Generating..." : "Generate all"}
            </Button>
          </div>
        )}

        {/* Export */}
        {analysisComplete && (
          <Button
            variant="secondary"
            size="sm"
            className="w-full"
            onClick={handleExport}
            disabled={exporting}
          >
            {exporting ? "Exporting..." : "Export full report (PDF)"}
          </Button>
        )}

        {/* Re-run analysis */}
        {analysisComplete && (
          <Button
            variant="ghost"
            size="sm"
            className="w-full"
            onClick={onRerunAnalysis}
            disabled={analysisRunning}
          >
            {analysisRunning ? "Running..." : "Re-run analysis"}
          </Button>
        )}

        {/* Empty state */}
        {!analysisComplete && (
          <p className="text-xs text-bone-200/50">
            Run analysis to unlock quick actions.
          </p>
        )}
      </div>
    </div>
  );
}
