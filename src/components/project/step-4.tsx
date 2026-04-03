import { useEffect, useCallback, useState } from "react";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useProjectStore } from "@/stores/project-store";
import type { ChangeType, DimensionType, CreateChangeDimension } from "@/types";

// ---------------------------------------------------------------------------
// Map changeType → which dimension sections to seed
// ---------------------------------------------------------------------------

const DIMENSION_CONFIG: Record<
  ChangeType,
  { type: DimensionType; label: string }[]
> = {
  process: [{ type: "process", label: "Process Changes" }],
  technology: [{ type: "technology", label: "Technology Changes" }],
  structure: [{ type: "structure", label: "Structural Changes" }],
  mixed: [
    { type: "process", label: "Process Changes" },
    { type: "technology", label: "Technology Changes" },
    { type: "structure", label: "Structural Changes" },
  ],
};

// ---------------------------------------------------------------------------
// Examples (hardcoded from test project)
// ---------------------------------------------------------------------------

const EXAMPLES: Record<DimensionType, { current: string; future: string }> = {
  process: {
    current:
      "Each office runs independent month-end close, AP/AR, payroll, and reporting processes. Finance teams use local spreadsheets and tools. The close takes 12 days and each office produces its own P&L using different chart of accounts.",
    future:
      "Centralized shared services centers handle all transactional finance. Standardized month-end close reduced from 12 days to 5. Single chart of accounts across all offices. Regional finance directors shift from managing transactions to strategic analysis.",
  },
  technology: {
    current:
      "Mix of QuickBooks, Sage, and custom Access databases across offices. No unified ERP. Each office manages its own IT infrastructure with different vendor relationships. No single source of truth for financial data.",
    future:
      "SAP S/4HANA as single ERP across all offices. Concur for expenses. SuccessFactors for HR. All offices on the same system by Q3. Real-time consolidated reporting available from day one of go-live.",
  },
  structure: {
    current:
      "Each office has its own finance team, HR team, and IT support reporting to the Office MD. Office MDs have full P&L accountability and direct control over all support functions. Informal influence networks are office-based.",
    future:
      "Finance, HR, and IT report into functional shared services leaders. Office MDs retain P&L ownership but lose direct control over support functions. Three shared services hubs: New York, London, Singapore.",
  },
};

// ---------------------------------------------------------------------------
// Step 4 root
// ---------------------------------------------------------------------------

export function Step4() {
  const changeType = useProjectStore((s) => s.step1.changeType);
  const projectDesc = useProjectStore((s) => s.step1.description);
  const changeDimensions = useProjectStore((s) => s.changeDimensions);
  const addChangeDimension = useProjectStore((s) => s.addChangeDimension);

  // AI dimension suggestions
  const [suggestions, setSuggestions] = useState<
    { dimensionType: string; label: string; currentStateHint: string; futureStateHint: string }[]
  >([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);
  const [suggestionsLoaded, setSuggestionsLoaded] = useState(false);

  // Seed dimensions when arriving with none
  useEffect(() => {
    if (changeDimensions.length > 0) return;
    DIMENSION_CONFIG[changeType].forEach((cfg) => {
      addChangeDimension({
        dimension_type: cfg.type,
        current_state: "",
        future_state: "",
      });
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const [suggestionsError, setSuggestionsError] = useState(false);

  // Fetch AI suggestions if description exists
  useEffect(() => {
    if (!projectDesc.trim() || suggestionsLoaded) return;
    setSuggestionsLoaded(true);
    setLoadingSuggestions(true);
    setSuggestionsError(false);

    fetch("/api/ai/suggest-dimensions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ projectDescription: projectDesc, changeType }),
    })
      .then((res) => {
        if (!res.ok) throw new Error();
        return res.json();
      })
      .then((data) => {
        if (data?.suggestions) setSuggestions(data.suggestions);
      })
      .catch(() => {
        setSuggestionsError(true);
        setSuggestionsLoaded(false); // Allow retry
      })
      .finally(() => setLoadingSuggestions(false));
  }, [projectDesc, changeType, suggestionsLoaded]);

  const sections = buildSections(changeDimensions, changeType);

  function handleAddSuggestion(s: typeof suggestions[0]) {
    addChangeDimension({
      dimension_type: s.dimensionType as DimensionType,
      current_state: "",
      future_state: "",
    });
    setSuggestions((prev) => prev.filter((x) => x !== s));
  }

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-semibold text-bone-50">
          Current vs Future State
        </h2>
        <p className="mt-1 text-sm text-bone-200">
          Describe what exists today and what will replace it. Use the guided prompts or write your own.
        </p>
      </div>

      {/* AI-suggested dimensions */}
      {suggestions.length > 0 && (
        <div className="rounded border border-amber-500/20 bg-amber-500/5 p-4">
          <p className="mb-3 text-xs font-medium text-amber-500">
            Suggested dimensions based on your project description:
          </p>
          <div className="space-y-2">
            {suggestions.map((s, i) => (
              <div key={i} className="flex items-center justify-between rounded bg-navy-800/50 px-3 py-2">
                <div>
                  <p className="text-sm font-medium capitalize text-bone-100">
                    {s.dimensionType}: {s.label}
                  </p>
                  <p className="text-xs text-bone-200/60">{s.currentStateHint}</p>
                </div>
                <Button size="sm" variant="secondary" onClick={() => handleAddSuggestion(s)}>
                  Add
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
      {loadingSuggestions && (
        <p className="text-xs text-bone-200/50">Analyzing your project description...</p>
      )}
      {suggestionsError && !loadingSuggestions && (
        <p className="text-xs text-bone-200/40">
          Could not load suggestions.{" "}
          <button
            type="button"
            onClick={() => { setSuggestionsLoaded(false); setSuggestionsError(false); }}
            className="text-amber-500 hover:text-amber-600"
          >
            Retry
          </button>
        </p>
      )}

      {/* Dimension sections */}
      {sections.map((section) => (
        <div key={section.type} className="space-y-4">
          <h3 className="text-sm font-medium uppercase tracking-wider text-bone-200">
            {section.label}
          </h3>

          {section.items.map((item) => (
            <GuidedDimensionRow
              key={item.storeIndex}
              storeIndex={item.storeIndex}
              dimensionType={section.type}
              showRemove={section.items.length > 1}
            />
          ))}

          <Button
            variant="ghost"
            size="sm"
            onClick={() =>
              addChangeDimension({
                dimension_type: section.type,
                current_state: "",
                future_state: "",
              })
            }
          >
            + Add another {section.label.toLowerCase().replace(" changes", "")} dimension
          </Button>
        </div>
      ))}

      <AddDimensionTypeButton
        changeDimensions={changeDimensions}
        changeType={changeType}
        onAdd={addChangeDimension}
      />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Guided dimension row (replaces plain DimensionRow)
// ---------------------------------------------------------------------------

function GuidedDimensionRow({
  storeIndex,
  dimensionType,
  showRemove,
}: {
  storeIndex: number;
  dimensionType: DimensionType;
  showRemove: boolean;
}) {
  const dim = useProjectStore((s) => s.changeDimensions[storeIndex]);
  const removeChangeDimension = useProjectStore((s) => s.removeChangeDimension);
  const updateChangeDimension = useProjectStore((s) => s.updateChangeDimension);

  const [mode, setMode] = useState<"guided" | "manual">("guided");
  const [showExample, setShowExample] = useState(false);

  // Guided prompt inputs
  const [currentQ1, setCurrentQ1] = useState("");
  const [currentQ2, setCurrentQ2] = useState("");
  const [currentQ3, setCurrentQ3] = useState("");
  const [futureQ1, setFutureQ1] = useState("");
  const [futureQ2, setFutureQ2] = useState("");
  const [futureQ3, setFutureQ3] = useState("");
  const [generatingCurrent, setGeneratingCurrent] = useState(false);
  const [generatingFuture, setGeneratingFuture] = useState(false);

  const updateField = useCallback(
    (field: "current_state" | "future_state", value: string) => {
      updateChangeDimension(storeIndex, { [field]: value });
    },
    [storeIndex, updateChangeDimension]
  );

  const [generateError, setGenerateError] = useState<string | null>(null);

  async function generateText(
    side: "current" | "future",
    answers: string[]
  ) {
    const brief = answers.filter(Boolean).join(". ");
    if (!brief) return;

    if (side === "current") setGeneratingCurrent(true);
    else setGeneratingFuture(true);
    setGenerateError(null);

    try {
      const res = await fetch("/api/ai/expand-input", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          field: side === "current" ? "current_state" : "future_state",
          briefInput: brief,
          context: { dimensionType },
        }),
      });

      if (!res.ok) {
        throw new Error("Generation failed. Try again.");
      }

      const { expandedText } = await res.json();
      updateField(
        side === "current" ? "current_state" : "future_state",
        expandedText
      );
    } catch (err) {
      setGenerateError(err instanceof Error ? err.message : "Generation failed");
    } finally {
      if (side === "current") setGeneratingCurrent(false);
      else setGeneratingFuture(false);
    }
  }

  if (!dim) return null;

  const currentState = dim.current_state ?? "";
  const futureState = dim.future_state ?? "";

  const example = EXAMPLES[dimensionType];
  const currentHasContent = currentState.trim() !== "";
  const futureHasContent = futureState.trim() !== "";

  return (
    <div className="relative rounded border border-navy-700 bg-navy-800/50 p-4">
      {/* Header row */}
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMode(mode === "guided" ? "manual" : "guided")}
            className="text-xs text-bone-200/60 hover:text-amber-500"
          >
            {mode === "guided" ? "Write my own" : "Use guided prompts"}
          </button>
          <button
            type="button"
            onClick={() => setShowExample(!showExample)}
            className="text-xs text-bone-200/60 hover:text-amber-500"
          >
            {showExample ? "Hide example" : "See example"}
          </button>
        </div>
        {showRemove && (
          <button
            type="button"
            onClick={() => removeChangeDimension(storeIndex)}
            className="rounded p-1 text-bone-200/40 hover:bg-navy-700 hover:text-red-500"
            aria-label="Remove dimension"
          >
            <XIcon className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Example panel */}
      {showExample && (
        <div className="mb-4 rounded bg-navy-800/80 p-3">
          <p className="mb-2 text-xs font-medium text-bone-200/50">Example</p>
          <div className="grid grid-cols-2 gap-3 text-xs text-bone-200/70">
            <div>
              <p className="mb-1 font-medium text-bone-200/50">Current state</p>
              <p className="leading-relaxed">{example.current}</p>
            </div>
            <div>
              <p className="mb-1 font-medium text-bone-200/50">Future state</p>
              <p className="leading-relaxed">{example.future}</p>
            </div>
          </div>
        </div>
      )}

      {mode === "guided" ? (
        /* Guided mode */
        <div className="grid grid-cols-2 gap-4">
          {/* Current state guided */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-bone-200">Current state</p>
            <input
              placeholder="What systems/tools are in use today?"
              value={currentQ1}
              onChange={(e) => setCurrentQ1(e.target.value)}
              className="block w-full rounded border border-navy-700 bg-navy-800 px-2.5 py-1.5 text-xs text-bone-50 placeholder:text-bone-200/30 focus:border-amber-500 focus:outline-none"
            />
            <input
              placeholder="What are the main pain points?"
              value={currentQ2}
              onChange={(e) => setCurrentQ2(e.target.value)}
              className="block w-full rounded border border-navy-700 bg-navy-800 px-2.5 py-1.5 text-xs text-bone-50 placeholder:text-bone-200/30 focus:border-amber-500 focus:outline-none"
            />
            <input
              placeholder="How many variations exist across teams?"
              value={currentQ3}
              onChange={(e) => setCurrentQ3(e.target.value)}
              className="block w-full rounded border border-navy-700 bg-navy-800 px-2.5 py-1.5 text-xs text-bone-50 placeholder:text-bone-200/30 focus:border-amber-500 focus:outline-none"
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={() => generateText("current", [currentQ1, currentQ2, currentQ3])}
              disabled={generatingCurrent || (!currentQ1 && !currentQ2 && !currentQ3)}
            >
              {generatingCurrent ? "Generating..." : "Generate description"}
            </Button>
            {currentHasContent && (
              <Textarea
                rows={3}
                value={currentState}
                onChange={(e) => updateField("current_state", e.target.value)}
                className="mt-1"
              />
            )}
          </div>

          {/* Future state guided */}
          <div className="space-y-2">
            <p className="text-xs font-medium text-bone-200">Future state</p>
            <input
              placeholder="What's the target system/process?"
              value={futureQ1}
              onChange={(e) => setFutureQ1(e.target.value)}
              className="block w-full rounded border border-navy-700 bg-navy-800 px-2.5 py-1.5 text-xs text-bone-50 placeholder:text-bone-200/30 focus:border-amber-500 focus:outline-none"
            />
            <input
              placeholder="What's the main improvement?"
              value={futureQ2}
              onChange={(e) => setFutureQ2(e.target.value)}
              className="block w-full rounded border border-navy-700 bg-navy-800 px-2.5 py-1.5 text-xs text-bone-50 placeholder:text-bone-200/30 focus:border-amber-500 focus:outline-none"
            />
            <input
              placeholder="What's the expected timeline?"
              value={futureQ3}
              onChange={(e) => setFutureQ3(e.target.value)}
              className="block w-full rounded border border-navy-700 bg-navy-800 px-2.5 py-1.5 text-xs text-bone-50 placeholder:text-bone-200/30 focus:border-amber-500 focus:outline-none"
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={() => generateText("future", [futureQ1, futureQ2, futureQ3])}
              disabled={generatingFuture || (!futureQ1 && !futureQ2 && !futureQ3)}
            >
              {generatingFuture ? "Generating..." : "Generate description"}
            </Button>
            {futureHasContent && (
              <Textarea
                rows={3}
                value={futureState}
                onChange={(e) => updateField("future_state", e.target.value)}
                className="mt-1"
              />
            )}
          </div>
          {generateError && (
            <p className="col-span-2 mt-1 text-xs text-red-500">{generateError}</p>
          )}
        </div>
      ) : (
        /* Manual mode — plain textareas */
        <div className="grid grid-cols-2 gap-4">
          <Textarea
            label="Current state"
            placeholder={EXAMPLES[dimensionType].current.slice(0, 80) + "..."}
            rows={4}
            value={currentState}
            onChange={(e) => updateField("current_state", e.target.value)}
          />
          <Textarea
            label="Future state"
            placeholder={EXAMPLES[dimensionType].future.slice(0, 80) + "..."}
            rows={4}
            value={futureState}
            onChange={(e) => updateField("future_state", e.target.value)}
          />
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Add dimension type button (unchanged)
// ---------------------------------------------------------------------------

function AddDimensionTypeButton({
  changeDimensions,
  changeType,
  onAdd,
}: {
  changeDimensions: CreateChangeDimension[];
  changeType: ChangeType;
  onAdd: (dim: CreateChangeDimension) => void;
}) {
  if (changeType === "mixed") return null;

  const existingTypes = new Set(changeDimensions.map((d) => d.dimension_type));
  const allTypes: { type: DimensionType; label: string }[] = [
    { type: "process", label: "process" },
    { type: "technology", label: "technology" },
    { type: "structure", label: "structural" },
  ];
  const missing = allTypes.filter((t) => !existingTypes.has(t.type));

  if (missing.length === 0) return null;

  return (
    <div className="border-t border-navy-700 pt-4">
      <p className="mb-2 text-xs text-bone-200/60">
        Add another dimension type:
      </p>
      <div className="flex gap-2">
        {missing.map((m) => (
          <Button
            key={m.type}
            variant="secondary"
            size="sm"
            onClick={() =>
              onAdd({
                dimension_type: m.type,
                current_state: "",
                future_state: "",
              })
            }
          >
            + {m.label.charAt(0).toUpperCase() + m.label.slice(1)}
          </Button>
        ))}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

interface Section {
  type: DimensionType;
  label: string;
  items: { storeIndex: number }[];
}

function buildSections(
  dims: CreateChangeDimension[],
  changeType: ChangeType
): Section[] {
  const typeOrder: DimensionType[] = ["process", "technology", "structure"];
  const labelMap: Record<DimensionType, string> = {
    process: "Process Changes",
    technology: "Technology Changes",
    structure: "Structural Changes",
  };

  const grouped = new Map<DimensionType, { storeIndex: number }[]>();
  dims.forEach((dim, i) => {
    if (!dim.dimension_type) return;
    const list = grouped.get(dim.dimension_type) ?? [];
    list.push({ storeIndex: i });
    grouped.set(dim.dimension_type, list);
  });

  return typeOrder
    .filter((t) => grouped.has(t))
    .map((t) => ({
      type: t,
      label: labelMap[t],
      items: grouped.get(t)!,
    }));
}

function XIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
    >
      <path d="M4 4l8 8M12 4l-8 8" />
    </svg>
  );
}
