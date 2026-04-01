"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { Button } from "@/components/ui/button";
import { trackEdit, trackAiAdjustment } from "@/lib/analytics/edit-tracker";
import type { CommType, Tone } from "@/types";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CommItem {
  id: string;
  comm_type: CommType;
  subject: string;
  body: string;
  target_audience: string;
  tone: Tone;
  created_at: string;
}

export interface RoleOption {
  id: string;
  title: string;
  department: string;
  impact_level: string | null;
}

export interface CommsViewProps {
  projectId: string;
  initialComms: CommItem[];
  roles: RoleOption[];
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const COMM_TYPE_OPTIONS: { value: CommType; label: string }[] = [
  { value: "leadership", label: "Leadership announcement" },
  { value: "manager_talking_points", label: "Manager talking points" },
  { value: "persona_faq", label: "Persona FAQ" },
  { value: "timeline", label: "Timeline update" },
];

const TONE_OPTIONS: { value: Tone; label: string }[] = [
  { value: "formal", label: "Formal" },
  { value: "conversational", label: "Conversational" },
  { value: "urgent", label: "Urgent" },
];

const COMM_TYPE_ICONS: Record<CommType, string> = {
  leadership: "L",
  manager_talking_points: "M",
  persona_faq: "Q",
  timeline: "T",
};

// ---------------------------------------------------------------------------
// Root component
// ---------------------------------------------------------------------------

export function CommsView({ projectId, initialComms, roles }: CommsViewProps) {
  const [comms, setComms] = useState<CommItem[]>(initialComms);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialComms[0]?.id ?? null
  );
  const [showNewForm, setShowNewForm] = useState(false);
  const [packProgress, setPackProgress] = useState<string | null>(null);

  const selected = comms.find((c) => c.id === selectedId) ?? null;

  function handleGenerated(comm: CommItem) {
    setComms((prev) => [comm, ...prev]);
    setSelectedId(comm.id);
    setShowNewForm(false);
  }

  function handleUpdated(updated: CommItem) {
    setComms((prev) =>
      prev.map((c) => (c.id === updated.id ? updated : c))
    );
  }

  // -----------------------------------------------------------------------
  // Generate starter pack
  // -----------------------------------------------------------------------

  async function generateStarterPack() {
    const highImpactRole = roles.find((r) => r.impact_level === "high") ?? roles[0];
    if (!highImpactRole) return;

    const pack: { commType: CommType; tone: Tone; audience: string; roleId?: string }[] = [
      { commType: "leadership", tone: "formal", audience: "All employees" },
      { commType: "manager_talking_points", tone: "conversational", audience: "All employees" },
      { commType: "persona_faq", tone: "conversational", audience: highImpactRole.title, roleId: highImpactRole.id },
      { commType: "timeline", tone: "formal", audience: "All employees" },
    ];

    for (let i = 0; i < pack.length; i++) {
      const item = pack[i];
      const label = COMM_TYPE_OPTIONS.find((o) => o.value === item.commType)?.label ?? item.commType;
      setPackProgress(`Generating ${label} (${i + 1}/${pack.length})...`);

      try {
        const res = await fetch("/api/ai/generate-comms", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            projectId,
            commType: item.commType,
            targetAudience: item.audience,
            tone: item.tone,
            roleId: item.roleId,
          }),
        });

        if (res.ok) {
          const data = await res.json();
          const newComm: CommItem = {
            id: data.id,
            comm_type: item.commType,
            subject: data.subject,
            body: data.body,
            target_audience: item.audience,
            tone: item.tone,
            created_at: new Date().toISOString(),
          };
          setComms((prev) => [newComm, ...prev]);
          setSelectedId(newComm.id);
        }
      } catch {
        // Continue with remaining items
      }
    }

    setPackProgress(null);
  }

  return (
    <div className="flex h-[calc(100vh-8rem)] gap-0 overflow-hidden rounded border border-navy-700">
      {/* Left panel: Library */}
      <div className="flex w-80 shrink-0 flex-col border-r border-navy-700 bg-navy-800">
        <div className="space-y-2 border-b border-navy-700 p-3">
          <Button
            size="sm"
            className="w-full"
            onClick={() => {
              setShowNewForm(true);
              setSelectedId(null);
            }}
          >
            + New Communication
          </Button>
          <Button
            variant="secondary"
            size="sm"
            className="w-full"
            onClick={generateStarterPack}
            disabled={!!packProgress}
          >
            {packProgress ? (
              <span className="flex items-center gap-1.5">
                <Spinner />
                <span className="truncate text-xs">{packProgress}</span>
              </span>
            ) : (
              "Generate starter pack"
            )}
          </Button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {comms.length === 0 && !packProgress ? (
            <p className="px-4 py-8 text-center text-xs text-bone-200/50">
              No communications yet
            </p>
          ) : (
            comms.map((comm) => (
              <button
                key={comm.id}
                type="button"
                onClick={() => {
                  setSelectedId(comm.id);
                  setShowNewForm(false);
                }}
                className={`flex w-full items-start gap-3 border-b border-navy-700/50 px-4 py-3 text-left transition-colors ${
                  selectedId === comm.id
                    ? "bg-navy-700"
                    : "hover:bg-navy-800/80"
                }`}
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded bg-navy-700 text-xs font-bold text-amber-500">
                  {COMM_TYPE_ICONS[comm.comm_type]}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-bone-50">
                    {comm.subject || "Untitled"}
                  </p>
                  <p className="mt-0.5 text-xs text-bone-200">
                    {comm.target_audience}
                  </p>
                  <p className="text-xs text-bone-200/50">
                    {formatDate(comm.created_at)}
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      </div>

      {/* Right panel: Editor */}
      <div className="flex-1 overflow-y-auto bg-navy-900">
        {showNewForm ? (
          <GenerateForm
            projectId={projectId}
            roles={roles}
            onGenerated={handleGenerated}
            onCancel={() => setShowNewForm(false)}
          />
        ) : selected ? (
          <CommEditor comm={selected} projectId={projectId} onUpdated={handleUpdated} />
        ) : (
          <div className="flex h-full items-center justify-center">
            <p className="text-sm text-bone-200/50">
              Select a communication or create a new one
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Generate form
// ---------------------------------------------------------------------------

function GenerateForm({
  projectId,
  roles,
  onGenerated,
  onCancel,
}: {
  projectId: string;
  roles: RoleOption[];
  onGenerated: (comm: CommItem) => void;
  onCancel: () => void;
}) {
  const [commType, setCommType] = useState<CommType>("leadership");
  const [audience, setAudience] = useState("All employees");
  const [selectedRoleId, setSelectedRoleId] = useState<string | undefined>();
  const [tone, setTone] = useState<Tone>("formal");
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function handleAudienceChange(value: string) {
    if (value === "All employees") {
      setAudience("All employees");
      setSelectedRoleId(undefined);
    } else {
      const role = roles.find((r) => r.id === value);
      if (role) {
        setAudience(role.title);
        setSelectedRoleId(role.id);
      }
    }
  }

  async function handleGenerate() {
    setGenerating(true);
    setError(null);

    try {
      const res = await fetch("/api/ai/generate-comms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectId,
          commType,
          targetAudience: audience,
          tone,
          roleId: selectedRoleId,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? "Generation failed");
      }

      const data = await res.json();
      onGenerated({
        id: data.id,
        comm_type: commType,
        subject: data.subject,
        body: data.body,
        target_audience: audience,
        tone,
        created_at: new Date().toISOString(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed");
    } finally {
      setGenerating(false);
    }
  }

  return (
    <div className="p-6">
      <div className="mx-auto max-w-xl space-y-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-bone-50">
            New Communication
          </h2>
          <Button variant="ghost" size="sm" onClick={onCancel}>
            Cancel
          </Button>
        </div>

        {/* Type */}
        <div>
          <label className="mb-1.5 block text-sm font-medium text-bone-100">
            Type
          </label>
          <select
            value={commType}
            onChange={(e) => setCommType(e.target.value as CommType)}
            className="block w-full rounded border border-navy-700 bg-navy-800 px-3 py-2 text-sm text-bone-50 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
          >
            {COMM_TYPE_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value} className="bg-navy-800">
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Audience */}
        <div>
          <label className="mb-1.5 block text-sm font-medium text-bone-100">
            Audience
          </label>
          <select
            value={selectedRoleId ?? "All employees"}
            onChange={(e) => handleAudienceChange(e.target.value)}
            className="block w-full rounded border border-navy-700 bg-navy-800 px-3 py-2 text-sm text-bone-50 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
          >
            <option value="All employees" className="bg-navy-800">
              All employees
            </option>
            {roles.map((role) => (
              <option key={role.id} value={role.id} className="bg-navy-800">
                {role.title} ({role.department})
              </option>
            ))}
          </select>
        </div>

        {/* Tone */}
        <div>
          <label className="mb-1.5 block text-sm font-medium text-bone-100">
            Tone
          </label>
          <div className="flex gap-2">
            {TONE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setTone(opt.value)}
                className={`rounded px-4 py-1.5 text-sm font-medium transition-colors ${
                  tone === opt.value
                    ? "bg-amber-500 text-navy-950"
                    : "bg-navy-700 text-bone-200 hover:bg-navy-700/80"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="text-sm text-red-500">{error}</p>}

        <Button onClick={handleGenerate} disabled={generating} className="w-full">
          {generating ? (
            <span className="flex items-center gap-2">
              <Spinner /> Generating...
            </span>
          ) : (
            "Generate"
          )}
        </Button>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Communication editor
// ---------------------------------------------------------------------------

function CommEditor({
  comm,
  projectId,
  onUpdated,
}: {
  comm: CommItem;
  projectId: string;
  onUpdated: (c: CommItem) => void;
}) {
  const [subject, setSubject] = useState(comm.subject);
  const [body, setBody] = useState(comm.body);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [adjusting, setAdjusting] = useState<string | null>(null);
  const [toneMenuOpen, setToneMenuOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [bodyEdited, setBodyEdited] = useState(false);

  // Snapshot of body when user started editing (for diff)
  const bodySnapshotRef = useRef(comm.body);
  const editStartRef = useRef(0);

  // Reset when selection changes
  useEffect(() => {
    setSubject(comm.subject);
    setBody(comm.body);
    bodySnapshotRef.current = comm.body;
    if (bodyRef.current) {
      bodyRef.current.innerText = comm.body;
    }
    setAdjusting(null);
    setToneMenuOpen(false);
    setCopied(false);
    setBodyEdited(false);
  }, [comm.id, comm.subject, comm.body]);

  const wordCount = body.split(/\s+/).filter(Boolean).length;
  const readingTime = Math.max(1, Math.round(wordCount / 200));

  async function handleAdjust(
    adjustment: "simplify" | "more_specific" | "change_tone",
    newTone?: Tone
  ) {
    setAdjusting(adjustment);
    setToneMenuOpen(false);

    try {
      const res = await fetch("/api/ai/adjust-comms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          communicationId: comm.id,
          adjustment,
          newTone,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => null);
        throw new Error(data?.error ?? "Adjustment failed");
      }

      const { communication } = await res.json();
      const updated: CommItem = {
        ...comm,
        subject: communication.subject,
        body: communication.body,
        tone: communication.tone,
      };
      setSubject(communication.subject);
      setBody(communication.body);
      if (bodyRef.current) {
        bodyRef.current.innerText = communication.body;
      }
      onUpdated(updated);

      // Track AI adjustment
      trackAiAdjustment({
        projectId,
        sourceId: comm.id,
        fieldName: "body",
        adjustmentType: adjustment,
        originalLength: bodySnapshotRef.current.length,
        newLength: communication.body.length,
      });
      bodySnapshotRef.current = communication.body;
    } catch {
      // Silently fail — body stays as-is
    } finally {
      setAdjusting(null);
    }
  }

  // Track manual edits on blur
  function handleBodyBlur() {
    const currentBody = bodyRef.current?.innerText ?? body;
    if (currentBody !== bodySnapshotRef.current) {
      setBodyEdited(true);
      trackEdit({
        projectId,
        sourceType: "communication",
        sourceId: comm.id,
        fieldName: "body",
        originalText: bodySnapshotRef.current,
        editedText: currentBody,
        timeToEditSeconds: editStartRef.current
          ? Math.round((Date.now() - editStartRef.current) / 1000)
          : 0,
      });
      bodySnapshotRef.current = currentBody;
    }
  }

  const handleCopy = useCallback(async () => {
    const text = `${subject}\n\n${body}`;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }, [subject, body]);

  const commTypeLabel =
    COMM_TYPE_OPTIONS.find((o) => o.value === comm.comm_type)?.label ??
    comm.comm_type;

  return (
    <div className="p-6">
      <div className="mx-auto max-w-2xl space-y-6">
        {/* Subject */}
        <input
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          className="block w-full border-b border-navy-700 bg-transparent pb-2 text-xl font-semibold text-bone-50 placeholder:text-bone-200/30 focus:border-amber-500 focus:outline-none"
          placeholder="Subject line"
        />

        {/* Body — managed via ref only, no React children */}
        <div className="relative">
          {bodyEdited && (
            <span className="absolute right-2 top-2 rounded bg-amber-500/15 px-1.5 py-0.5 text-xs text-amber-500">
              edited
            </span>
          )}
          <div
            ref={bodyRef}
            contentEditable
            suppressContentEditableWarning
            onFocus={() => { editStartRef.current = Date.now(); }}
            onBlur={handleBodyBlur}
            onInput={() => {
              if (bodyRef.current) {
                setBody(bodyRef.current.innerText);
              }
            }}
            className="min-h-[300px] whitespace-pre-wrap rounded border border-navy-700 bg-navy-800 px-4 py-3 text-sm leading-relaxed text-bone-100 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
        </div>

        {/* AI adjustment buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <AdjustButton
            label="Simplify language"
            loading={adjusting === "simplify"}
            disabled={!!adjusting}
            onClick={() => handleAdjust("simplify")}
          />
          <AdjustButton
            label="Add more detail"
            loading={adjusting === "more_specific"}
            disabled={!!adjusting}
            onClick={() => handleAdjust("more_specific")}
          />

          {/* Change tone with dropdown */}
          <div className="relative">
            <AdjustButton
              label="Change tone"
              loading={adjusting === "change_tone"}
              disabled={!!adjusting}
              onClick={() => setToneMenuOpen(!toneMenuOpen)}
            />
            {toneMenuOpen && (
              <div className="absolute left-0 top-full z-10 mt-1 rounded border border-navy-700 bg-navy-800 py-1 shadow-lg">
                {TONE_OPTIONS.filter((t) => t.value !== comm.tone).map(
                  (opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => handleAdjust("change_tone", opt.value)}
                      className="block w-full px-4 py-1.5 text-left text-sm text-bone-200 hover:bg-navy-700 hover:text-bone-50"
                    >
                      {opt.label}
                    </button>
                  )
                )}
              </div>
            )}
          </div>
        </div>

        {/* Metadata */}
        <div className="flex flex-wrap items-center gap-4 text-xs text-bone-200">
          <span>{wordCount} words</span>
          <span>{readingTime} min read</span>
          <Badge>{commTypeLabel}</Badge>
          <Badge className="capitalize">{comm.tone}</Badge>
          <Badge>{comm.target_audience}</Badge>
        </div>

        {/* Actions */}
        <div className="flex gap-2">
          <Button variant="secondary" size="sm" onClick={handleCopy}>
            {copied ? "Copied" : "Copy to clipboard"}
          </Button>
          <PdfExportButton communicationId={comm.id} subject={comm.subject} />
        </div>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shared sub-components
// ---------------------------------------------------------------------------

function AdjustButton({
  label,
  loading,
  disabled,
  onClick,
}: {
  label: string;
  loading: boolean;
  disabled: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex items-center gap-1.5 rounded border border-navy-700 px-3 py-1.5 text-xs font-medium text-bone-200 transition-colors hover:bg-navy-800 hover:text-bone-50 disabled:pointer-events-none disabled:opacity-50"
    >
      {loading && <Spinner />}
      {label}
    </button>
  );
}

function Badge({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`rounded bg-navy-700 px-1.5 py-0.5 text-xs text-bone-200 ${className}`}
    >
      {children}
    </span>
  );
}

function Spinner() {
  return (
    <span className="inline-block h-3 w-3 animate-spin rounded-full border-2 border-amber-500 border-t-transparent" />
  );
}

function PdfExportButton({ communicationId, subject }: { communicationId: string; subject: string }) {
  const [exporting, setExporting] = useState(false);

  async function handleExport() {
    setExporting(true);
    try {
      const res = await fetch(`/api/export/comms?communicationId=${communicationId}`);
      if (!res.ok) throw new Error("Export failed");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${(subject || "communication").replace(/[^a-zA-Z0-9-_ ]/g, "").replace(/\s+/g, "-").slice(0, 50)}.pdf`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch {
      // Silently fail
    } finally {
      setExporting(false);
    }
  }

  return (
    <Button variant="secondary" size="sm" onClick={handleExport} disabled={exporting}>
      {exporting ? "Exporting..." : "Export as PDF"}
    </Button>
  );
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });
  } catch {
    return "";
  }
}
