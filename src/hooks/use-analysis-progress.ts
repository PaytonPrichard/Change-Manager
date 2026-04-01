import { useState, useCallback, useRef } from "react";

// ---------------------------------------------------------------------------
// Types matching the NDJSON events from /api/ai/analyze
// ---------------------------------------------------------------------------

export interface ProgressEvent {
  step: string;
  status: "in_progress" | "complete" | "error";
  current?: string;
  progress?: string;
  message?: string;
  failedRoles?: { role: string; error: string }[];
}

export interface AnalysisProgress {
  isRunning: boolean;
  currentStep: string | null;
  currentRole: string | null;
  progress: string | null;
  error: string | null;
  completedSteps: string[];
  failedRoles: { role: string; error: string }[];
  startAnalysis: () => void;
  cancel: () => void;
}

export function useAnalysisProgress(
  projectId: string,
  onComplete?: () => void
): AnalysisProgress {
  const [isRunning, setIsRunning] = useState(false);
  const [currentStep, setCurrentStep] = useState<string | null>(null);
  const [currentRole, setCurrentRole] = useState<string | null>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [completedSteps, setCompletedSteps] = useState<string[]>([]);
  const [failedRoles, setFailedRoles] = useState<
    { role: string; error: string }[]
  >([]);
  const abortRef = useRef<AbortController | null>(null);

  const cancel = useCallback(() => {
    abortRef.current?.abort();
  }, []);

  const startAnalysis = useCallback(async () => {
    // Reset state
    setIsRunning(true);
    setCurrentStep(null);
    setCurrentRole(null);
    setProgress(null);
    setError(null);
    setCompletedSteps([]);
    setFailedRoles([]);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/ai/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ projectId }),
        signal: controller.signal,
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? `Request failed (${res.status})`);
      }

      if (!res.body) {
        throw new Error("No response stream");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });

        // Process complete lines
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;

          try {
            const event = JSON.parse(trimmed) as ProgressEvent;
            handleEvent(event);
          } catch {
            // Skip malformed lines
          }
        }
      }

      // Process any remaining buffer
      if (buffer.trim()) {
        try {
          const event = JSON.parse(buffer.trim()) as ProgressEvent;
          handleEvent(event);
        } catch {
          // Skip
        }
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setError("Analysis cancelled");
      } else {
        setError(err instanceof Error ? err.message : "Analysis failed");
      }
    } finally {
      setIsRunning(false);
      abortRef.current = null;
    }

    function handleEvent(event: ProgressEvent) {
      if (event.status === "error") {
        setError(event.message ?? "Unknown error");
        return;
      }

      if (event.step === "warnings" && event.failedRoles) {
        setFailedRoles(event.failedRoles);
        return;
      }

      if (event.status === "complete") {
        if (event.step === "complete") {
          setCurrentStep("complete");
          setCurrentRole(null);
          setProgress(null);
          onComplete?.();
          return;
        }
        setCompletedSteps((prev) =>
          prev.includes(event.step) ? prev : [...prev, event.step]
        );
        return;
      }

      // in_progress
      setCurrentStep(event.step);
      if (event.current) setCurrentRole(event.current);
      if (event.progress) setProgress(event.progress);
    }
  }, [projectId, onComplete]);

  return {
    isRunning,
    currentStep,
    currentRole,
    progress,
    error,
    completedSteps,
    failedRoles,
    startAnalysis,
    cancel,
  };
}
