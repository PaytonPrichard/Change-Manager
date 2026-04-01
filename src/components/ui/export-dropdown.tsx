"use client";

import { useState, useRef, useEffect } from "react";
import { Button } from "./button";

interface ExportOption {
  label: string;
  url: string;
  filename: string;
}

interface Props {
  options: ExportOption[];
  disabled?: boolean;
  disabledTooltip?: string;
}

export function ExportDropdown({ options, disabled, disabledTooltip }: Props) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  async function handleDownload(option: ExportOption) {
    setLoading(option.label);
    setError(null);
    setOpen(false);

    try {
      const res = await fetch(option.url);
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? `Export failed (${res.status})`);
      }

      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = option.filename;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setLoading(null);
    }
  }

  return (
    <div ref={ref} className="relative">
      <Button
        variant="secondary"
        size="sm"
        onClick={() => !disabled && setOpen(!open)}
        disabled={disabled || !!loading}
        title={disabled ? disabledTooltip : undefined}
      >
        {loading ? (
          <span className="flex items-center gap-1.5">
            <span className="h-3 w-3 animate-spin rounded-full border-2 border-amber-500 border-t-transparent" />
            Exporting...
          </span>
        ) : (
          "Export"
        )}
      </Button>

      {open && (
        <div className="absolute right-0 top-full z-20 mt-1 min-w-48 rounded border border-navy-700 bg-navy-800 py-1 shadow-lg">
          {options.map((opt) => (
            <button
              key={opt.label}
              type="button"
              onClick={() => handleDownload(opt)}
              className="block w-full px-4 py-2 text-left text-sm text-bone-200 hover:bg-navy-700 hover:text-bone-50"
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      {error && (
        <p className="absolute right-0 top-full mt-1 text-xs text-red-500">
          {error}
        </p>
      )}
    </div>
  );
}
