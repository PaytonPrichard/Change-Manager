"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useProjectStore } from "@/stores/project-store";
import type { TemplateData } from "@/stores/project-store";

interface TemplateRow {
  id: string;
  user_id: string;
  name: string;
  description: string | null;
  category: string;
  is_public: boolean;
  use_count: number;
  template_data: Record<string, unknown>;
  created_at: string;
}

const CATEGORY_LABELS: Record<string, string> = {
  erp_implementation: "ERP Implementation",
  restructuring: "Restructuring",
  m_and_a_integration: "M&A Integration",
  operating_model: "Operating Model",
  technology_rollout: "Technology Rollout",
  workplace_transformation: "Workplace Transformation",
  custom: "Custom",
};

interface Props {
  templates: TemplateRow[];
  userId: string;
}

export function TemplatesBrowser({ templates, userId }: Props) {
  const router = useRouter();
  const loadFromTemplate = useProjectStore((s) => s.loadFromTemplate);
  const [tab, setTab] = useState<"all" | "mine">("all");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [search, setSearch] = useState("");

  const filtered = templates.filter((t) => {
    if (tab === "mine" && t.user_id !== userId) return false;
    if (categoryFilter && t.category !== categoryFilter) return false;
    if (search) {
      const q = search.toLowerCase();
      return (
        t.name.toLowerCase().includes(q) ||
        (t.description ?? "").toLowerCase().includes(q)
      );
    }
    return true;
  });

  const categories = [...new Set(templates.map((t) => t.category))].sort();

  function handleUse(template: TemplateRow) {
    loadFromTemplate(template.id, template.template_data as unknown as TemplateData);

    // Increment use_count in the background
    fetch(`/api/templates`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ _incrementUseCount: template.id }),
    }).catch(() => {});

    router.push("/projects/new");
  }

  async function handleDelete(id: string) {
    await fetch(`/api/templates?id=${id}`, { method: "DELETE" });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Tabs + filters */}
      <div className="flex flex-wrap items-center gap-4">
        <div className="flex gap-1 rounded bg-navy-800 p-1">
          <TabBtn active={tab === "all"} onClick={() => setTab("all")}>
            All Templates
          </TabBtn>
          <TabBtn active={tab === "mine"} onClick={() => setTab("mine")}>
            My Templates
          </TabBtn>
        </div>

        <select
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value)}
          className="rounded border border-navy-700 bg-navy-800 px-3 py-1.5 text-sm text-bone-50 focus:border-amber-500 focus:outline-none"
        >
          <option value="" className="bg-navy-800">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c} className="bg-navy-800">
              {CATEGORY_LABELS[c] ?? c}
            </option>
          ))}
        </select>

        <div className="flex-1">
          <Input
            placeholder="Search templates..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Grid */}
      {filtered.length === 0 ? (
        <p className="py-12 text-center text-sm text-bone-200/50">
          No templates found.
        </p>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((t) => (
            <div
              key={t.id}
              className="flex flex-col rounded border border-navy-700 bg-navy-800 p-5"
            >
              <div className="flex items-start justify-between gap-2">
                <h3 className="text-sm font-medium text-bone-50">{t.name}</h3>
                <span className="shrink-0 rounded bg-navy-700 px-1.5 py-0.5 text-xs text-bone-200">
                  {CATEGORY_LABELS[t.category] ?? t.category}
                </span>
              </div>

              {t.description && (
                <p className="mt-2 text-xs text-bone-200 line-clamp-2">
                  {t.description}
                </p>
              )}

              <div className="mt-3 flex items-center gap-3 text-xs text-bone-200/60">
                {t.use_count > 0 && <span>Used {t.use_count}x</span>}
                {t.is_public && t.user_id !== userId && <span>Public</span>}
                {t.user_id === userId && <span>By you</span>}
              </div>

              <div className="mt-auto flex items-center gap-2 pt-4">
                <Button size="sm" onClick={() => handleUse(t)}>
                  Use Template
                </Button>
                {t.user_id === userId && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(t.id)}
                  >
                    Delete
                  </Button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function TabBtn({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded px-3 py-1.5 text-sm font-medium transition-colors ${
        active
          ? "bg-navy-700 text-bone-50"
          : "text-bone-200 hover:text-bone-100"
      }`}
    >
      {children}
    </button>
  );
}
