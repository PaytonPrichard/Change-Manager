"use client";

import { useState } from "react";
import { Textarea } from "./textarea";
import { Button } from "./button";

interface Props {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  expandField: "description" | "rationale";
  expandContext?: Record<string, string | undefined>;
  rows?: number;
  hint?: string;
}

export function ExpandableTextarea({
  id,
  label,
  placeholder,
  value,
  onChange,
  expandField,
  expandContext = {},
  rows = 3,
  hint,
}: Props) {
  const [expanding, setExpanding] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleExpand() {
    if (!value.trim()) return;
    setExpanding(true);
    setError(null);
    setPreview(null);

    try {
      const res = await fetch("/api/ai/expand-input", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          field: expandField,
          briefInput: value,
          context: expandContext,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? "Expansion failed");
      }

      const { expandedText } = await res.json();
      setPreview(expandedText);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Expansion failed");
    } finally {
      setExpanding(false);
    }
  }

  function handleAccept() {
    if (preview) {
      onChange(preview);
      setPreview(null);
    }
  }

  function handleDiscard() {
    setPreview(null);
  }

  return (
    <div>
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <Textarea
            id={id}
            label={label}
            placeholder={placeholder}
            rows={rows}
            value={value}
            onChange={(e) => onChange(e.target.value)}
          />
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={handleExpand}
          disabled={expanding || !value.trim()}
          className="shrink-0 mb-[1px]"
        >
          {expanding ? (
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 animate-spin rounded-full border-2 border-amber-500 border-t-transparent" />
              Expanding...
            </span>
          ) : (
            "Expand with AI"
          )}
        </Button>
      </div>

      {hint && !preview && (
        <p className="mt-1 text-xs text-bone-200/50">{hint}</p>
      )}

      {error && (
        <p className="mt-2 text-xs text-red-500">{error}</p>
      )}

      {/* Preview */}
      {preview && (
        <div className="mt-3 rounded border border-amber-500/30 bg-amber-500/5 p-4">
          <p className="mb-2 text-xs font-medium uppercase tracking-wider text-amber-500">
            AI-expanded preview
          </p>
          <p className="text-sm leading-relaxed text-bone-100">{preview}</p>
          <div className="mt-3 flex gap-2">
            <Button size="sm" onClick={handleAccept}>
              Use this
            </Button>
            <Button variant="ghost" size="sm" onClick={handleExpand} disabled={expanding}>
              Regenerate
            </Button>
            <Button variant="ghost" size="sm" onClick={handleDiscard}>
              Discard
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
