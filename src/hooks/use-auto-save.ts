import { useEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useProjectStore } from "@/stores/project-store";

const AUTO_SAVE_INTERVAL_MS = 30_000;

export interface AutoSaveStatus {
  /** "idle" | "saving" | "saved" | "error" | "dirty" */
  state: "idle" | "saving" | "saved" | "error" | "dirty";
  message: string | null;
}

export function useAutoSave() {
  const router = useRouter();
  const [status, setStatus] = useState<AutoSaveStatus>({
    state: "idle",
    message: null,
  });
  const intervalRef = useRef<ReturnType<typeof setInterval>>(undefined);
  const savedTimerRef = useRef<ReturnType<typeof setTimeout>>(undefined);

  const performSave = useCallback(async () => {
    const store = useProjectStore.getState();

    // Only auto-save if dirty and has at least a name
    if (!store.isDirty || !store.step1.name.trim()) return;

    setStatus({ state: "saving", message: null });

    const payload = {
      project: {
        name: store.step1.name,
        description: store.step1.description,
        change_type: store.step1.changeType,
        strategic_rationale: store.step2.strategicRationale,
        timeline_start: store.step2.timelineStart,
        timeline_end: store.step2.timelineEnd,
        status: "draft" as const,
      },
      roles: store.roles,
      changeDimensions: store.changeDimensions,
    };

    try {
      if (store.editProjectId) {
        // UPDATE existing draft
        const res = await fetch("/api/projects", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ projectId: store.editProjectId, ...payload }),
        });

        if (!res.ok) throw new Error("Auto-save failed");
      } else {
        // INSERT new draft
        const res = await fetch("/api/projects", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        if (!res.ok) throw new Error("Auto-save failed");

        const { id } = await res.json();
        useProjectStore.getState().setEditProjectId(id);

        // Update URL to the edit route without full reload
        router.replace(`/projects/${id}/edit`, { scroll: false });
      }

      useProjectStore.getState().markClean();
      setStatus({ state: "saved", message: "Draft saved" });

      // Clear "saved" message after 2 seconds
      clearTimeout(savedTimerRef.current);
      savedTimerRef.current = setTimeout(() => {
        setStatus({ state: "idle", message: null });
      }, 2000);
    } catch {
      setStatus({
        state: "error",
        message: "Auto-save failed — your changes are preserved locally",
      });
    }
  }, [router]);

  // Set up the interval
  useEffect(() => {
    intervalRef.current = setInterval(() => {
      const { isDirty, step1 } = useProjectStore.getState();
      if (isDirty && step1.name.trim()) {
        performSave();
      }
    }, AUTO_SAVE_INTERVAL_MS);

    return () => {
      clearInterval(intervalRef.current);
      clearTimeout(savedTimerRef.current);
    };
  }, [performSave]);

  // Track dirty state for the UI indicator
  useEffect(() => {
    const unsubscribe = useProjectStore.subscribe((state) => {
      if (
        state.isDirty &&
        status.state !== "saving" &&
        status.state !== "saved"
      ) {
        setStatus({ state: "dirty", message: "Unsaved changes" });
      }
    });
    return unsubscribe;
  }, [status.state]);

  /** Call this before a manual save to cancel pending auto-save state */
  const clearAutoSave = useCallback(() => {
    useProjectStore.getState().markClean();
    setStatus({ state: "idle", message: null });
  }, []);

  return { status, clearAutoSave };
}
