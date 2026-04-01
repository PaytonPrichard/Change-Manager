"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import type { ProjectOverviewData } from "./project-overview";

const CATEGORIES = [
  { value: "erp_implementation", label: "ERP Implementation" },
  { value: "restructuring", label: "Restructuring" },
  { value: "m_and_a_integration", label: "M&A Integration" },
  { value: "operating_model", label: "Operating Model" },
  { value: "technology_rollout", label: "Technology Rollout" },
  { value: "workplace_transformation", label: "Workplace Transformation" },
  { value: "custom", label: "Custom" },
];

interface Props {
  data: ProjectOverviewData;
  onClose: () => void;
}

function templatize(text: string): string {
  // Replace common specifics with placeholders
  return text
    .replace(/\b\d{4}[-/]\d{2}[-/]\d{2}\b/g, "[TIMELINE]")
    .replace(/\b(?:Q[1-4])\s+\d{4}\b/gi, "[TIMELINE]")
    .replace(
      /\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}\b/gi,
      "[TIMELINE]"
    );
}

export function SaveTemplateModal({ data, onClose }: Props) {
  const [name, setName] = useState(`${data.project.name} Template`);
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("custom");
  const [isPublic, setIsPublic] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [industryContext, setIndustryContext] = useState("");
  const [methodology, setMethodology] = useState("");
  const [additionalInstructions, setAdditionalInstructions] = useState("");

  async function handleSave() {
    setSaving(true);
    setError(null);

    try {
      const templateData = {
        change_type: data.project.change_type,
        description_template: templatize(data.project.description),
        rationale_template: templatize(data.project.strategic_rationale),
        suggested_roles: data.roles.map((r) => ({
          title: r.title,
          department: r.department,
          level: r.level,
        })),
        change_dimensions: data.dimensions.map((d) => ({
          dimensionType: d.dimension_type,
          currentState_template: templatize(d.current_state),
          futureState_template: templatize(d.future_state),
        })),
        prompt_overrides: {
          ...(industryContext ? { industry_context: industryContext } : {}),
          ...(methodology ? { methodology_preferences: methodology } : {}),
          ...(additionalInstructions
            ? { additional_system_context: additionalInstructions }
            : {}),
        },
      };

      const res = await fetch("/api/templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name,
          description,
          category,
          isPublic,
          templateData,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? "Failed to save template");
      }

      setSaved(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setSaving(false);
    }
  }

  if (saved) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70">
        <div className="w-full max-w-md rounded border border-navy-700 bg-navy-800 p-6 shadow-xl">
          <p className="text-sm text-green-500">Template saved.</p>
          <Button variant="secondary" size="sm" className="mt-4" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70">
      <div className="w-full max-w-md rounded border border-navy-700 bg-navy-800 p-6 shadow-xl">
        <h3 className="text-lg font-semibold text-bone-50">Save as Template</h3>
        <p className="mt-1 text-xs text-bone-200">
          Dates and system-specific details are replaced with placeholders automatically.
          Review the template before sharing publicly.
        </p>

        <div className="mt-5 space-y-4">
          <Input
            id="tpl-name"
            label="Template name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <Textarea
            id="tpl-desc"
            label="When should someone use this template?"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={3}
          />
          <div>
            <label className="mb-1.5 block text-sm font-medium text-bone-100">
              Category
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="block w-full rounded border border-navy-700 bg-navy-800 px-3 py-2 text-sm text-bone-50 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
            >
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value} className="bg-navy-800">
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={isPublic}
              onChange={(e) => setIsPublic(e.target.checked)}
              className="h-4 w-4 rounded border-navy-700 bg-navy-800 text-amber-500 focus:ring-amber-500"
            />
            <span className="text-sm text-bone-100">Make public</span>
            <span className="text-xs text-bone-200">
              (visible to all Shift users)
            </span>
          </label>

          {/* Advanced: AI Customization */}
          <div className="border-t border-navy-700 pt-3">
            <button
              type="button"
              onClick={() => setShowAdvanced(!showAdvanced)}
              className="text-xs font-medium text-bone-200 hover:text-bone-100"
            >
              {showAdvanced ? "Hide" : "Show"} Advanced: AI Customization
            </button>
            {showAdvanced && (
              <div className="mt-3 space-y-3">
                <Textarea
                  id="tpl-industry"
                  label="Industry context"
                  placeholder="Describe any industry-specific considerations the AI should account for"
                  value={industryContext}
                  onChange={(e) => setIndustryContext(e.target.value)}
                  rows={2}
                />
                <Textarea
                  id="tpl-methodology"
                  label="Methodology preference"
                  placeholder="If you follow a specific framework (ADKAR, Kotter, etc.), describe how you want the AI to incorporate it"
                  value={methodology}
                  onChange={(e) => setMethodology(e.target.value)}
                  rows={2}
                />
                <Textarea
                  id="tpl-additional"
                  label="Additional instructions"
                  placeholder="Any other guidance for how the AI should generate outputs for this type of transformation"
                  value={additionalInstructions}
                  onChange={(e) => setAdditionalInstructions(e.target.value)}
                  rows={2}
                />
              </div>
            )}
          </div>

          {error && <p className="text-sm text-red-500">{error}</p>}

          <div className="flex justify-end gap-2">
            <Button variant="ghost" size="sm" onClick={onClose}>
              Cancel
            </Button>
            <Button size="sm" onClick={handleSave} disabled={saving || !name.trim()}>
              {saving ? "Saving..." : "Save Template"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
