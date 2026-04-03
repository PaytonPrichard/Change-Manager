"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { createClient } from "@/lib/supabase/client";

interface ProjectData {
  id: string;
  name: string;
  description: string;
  strategic_rationale: string;
  timeline_start: string;
  timeline_end: string;
  status: string;
}

interface Props {
  project: ProjectData;
}

export function ProjectSettings({ project }: Props) {
  const router = useRouter();
  const { showToast } = useToast();

  const [name, setName] = useState(project.name);
  const [description, setDescription] = useState(project.description);
  const [rationale, setRationale] = useState(project.strategic_rationale);
  const [timelineStart, setTimelineStart] = useState(project.timeline_start);
  const [timelineEnd, setTimelineEnd] = useState(project.timeline_end);
  const [saving, setSaving] = useState(false);

  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("projects")
        .update({
          name,
          description,
          strategic_rationale: rationale,
          timeline_start: timelineStart || null,
          timeline_end: timelineEnd || null,
        })
        .eq("id", project.id);

      if (error) throw error;
      showToast("Project updated.");
      router.refresh();
    } catch {
      showToast("Failed to save changes.", "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const supabase = createClient();
      const { error } = await supabase
        .from("projects")
        .delete()
        .eq("id", project.id);

      if (error) throw error;
      showToast("Project deleted.");
      router.push("/projects");
    } catch {
      showToast("Failed to delete project.", "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="space-y-8">
      <h2 className="text-lg font-semibold text-bone-50">Project Settings</h2>

      {/* Editable fields */}
      <div className="max-w-xl space-y-5">
        <Input
          id="name"
          label="Project name"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <Textarea
          id="description"
          label="Description"
          rows={4}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
        />
        <Textarea
          id="rationale"
          label="Strategic rationale"
          rows={4}
          value={rationale}
          onChange={(e) => setRationale(e.target.value)}
        />
        <div className="grid grid-cols-2 gap-4">
          <Input
            id="timeline-start"
            label="Start date"
            type="date"
            value={timelineStart}
            onChange={(e) => setTimelineStart(e.target.value)}
          />
          <Input
            id="timeline-end"
            label="End date"
            type="date"
            value={timelineEnd}
            onChange={(e) => setTimelineEnd(e.target.value)}
          />
        </div>

        <div className="flex items-center gap-3">
          <Button onClick={handleSave} disabled={saving || !name.trim()}>
            {saving ? "Saving..." : "Save changes"}
          </Button>
          <Link
            href={`/projects/${project.id}/edit`}
            className="text-sm font-medium text-amber-500 hover:text-amber-600"
          >
            Edit in wizard
          </Link>
        </div>
      </div>

      {/* Danger zone */}
      <div className="max-w-xl rounded border border-red-500/30 p-5">
        <h3 className="text-sm font-medium text-red-500">Danger zone</h3>
        <p className="mt-1 text-xs text-bone-200">
          Deleting this project removes all roles, impacts, communications,
          and analytics data. This action cannot be undone.
        </p>
        <Button
          variant="secondary"
          size="sm"
          className="mt-4 border-red-500/30 text-red-500 hover:bg-red-500/10"
          onClick={() => setShowDeleteModal(true)}
        >
          Delete project
        </Button>
      </div>

      {/* Delete confirmation modal */}
      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70">
          <div className="w-full max-w-sm rounded border border-navy-700 bg-navy-800 p-6 shadow-xl">
            <h3 className="text-sm font-medium text-bone-50">
              Delete &ldquo;{project.name}&rdquo;?
            </h3>
            <p className="mt-2 text-xs text-bone-200">
              Type the project name below to confirm deletion.
            </p>
            <input
              type="text"
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              placeholder={project.name}
              className="mt-3 block w-full rounded border border-navy-700 bg-navy-900 px-3 py-2 text-sm text-bone-50 placeholder:text-bone-200/30 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500"
            />
            <div className="mt-4 flex justify-end gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setShowDeleteModal(false);
                  setDeleteConfirm("");
                }}
              >
                Cancel
              </Button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleteConfirm !== project.name || deleting}
                className="rounded bg-red-500 px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-red-500/80 disabled:pointer-events-none disabled:opacity-50"
              >
                {deleting ? "Deleting..." : "Delete permanently"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
