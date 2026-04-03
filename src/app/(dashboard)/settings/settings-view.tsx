"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { createClient } from "@/lib/supabase/client";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ProfileData {
  full_name: string;
  job_title: string;
  organization: string;
  ai_preferences: Record<string, string>;
  export_preferences: Record<string, unknown>;
}

interface Props {
  email: string;
  profile: ProfileData;
}

// ---------------------------------------------------------------------------
// Navigation sections
// ---------------------------------------------------------------------------

const NAV_ITEMS = [
  { id: "profile", label: "Profile" },
  { id: "ai-preferences", label: "AI Preferences" },
  { id: "export-defaults", label: "Export Defaults" },
  { id: "data-privacy", label: "Data & Privacy" },
  { id: "shortcuts", label: "Keyboard Shortcuts" },
  { id: "api-access", label: "API Access" },
];

// ---------------------------------------------------------------------------
// Root component
// ---------------------------------------------------------------------------

export function SettingsView({ email, profile }: Props) {
  const [activeSection, setActiveSection] = useState("profile");
  const rightPanelRef = useRef<HTMLDivElement>(null);

  // Scroll spy
  useEffect(() => {
    const panel = rightPanelRef.current;
    if (!panel) return;

    function handleScroll() {
      const sections = panel!.querySelectorAll("[data-section]");
      for (const section of sections) {
        const rect = section.getBoundingClientRect();
        if (rect.top <= 200) {
          setActiveSection(section.getAttribute("data-section") ?? "profile");
        }
      }
    }

    panel.addEventListener("scroll", handleScroll);
    return () => panel.removeEventListener("scroll", handleScroll);
  }, []);

  function scrollTo(id: string) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    setActiveSection(id);
  }

  return (
    <div className="flex gap-8">
      {/* Left nav */}
      <nav className="w-60 shrink-0">
        <h1 className="mb-4 text-2xl font-semibold tracking-tight text-bone-50">
          Settings
        </h1>
        <div className="space-y-1">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollTo(item.id)}
              className={`block w-full rounded px-3 py-2 text-left text-sm transition-colors ${
                activeSection === item.id
                  ? "bg-navy-800 text-amber-500"
                  : "text-bone-200 hover:bg-navy-800 hover:text-bone-50"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </nav>

      {/* Right panel */}
      <div
        ref={rightPanelRef}
        className="flex-1 space-y-12 overflow-y-auto"
      >
        <ProfileSection email={email} profile={profile} />
        <AiPreferencesSection preferences={profile.ai_preferences} />
        <ExportDefaultsSection
          preferences={profile.export_preferences}
          organization={profile.organization}
        />
        <DataPrivacySection />
        <ShortcutsSection />
        <ApiAccessSection />
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// 1. Profile
// ---------------------------------------------------------------------------

function ProfileSection({ email, profile }: { email: string; profile: ProfileData }) {
  const { showToast } = useToast();
  const [fullName, setFullName] = useState(profile.full_name);
  const [jobTitle, setJobTitle] = useState(profile.job_title);
  const [organization, setOrganization] = useState(profile.organization);
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ full_name: fullName, job_title: jobTitle, organization }),
      });
      if (!res.ok) throw new Error();
      showToast("Profile updated.");
    } catch {
      showToast("Failed to save profile.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section id="profile" data-section="profile">
      <SectionHeader title="Profile" description="Your personal information." />
      <div className="max-w-lg space-y-4">
        <Input id="full-name" label="Full name" value={fullName} onChange={(e) => setFullName(e.target.value)} />
        <div>
          <label className="mb-1.5 block text-sm font-medium text-bone-100">Email</label>
          <p className="rounded border border-navy-700 bg-navy-800/50 px-3 py-2 text-sm text-bone-200">{email}</p>
        </div>
        <Input id="job-title" label="Job title" placeholder="e.g., Change Management Consultant" value={jobTitle} onChange={(e) => setJobTitle(e.target.value)} />
        <Input id="organization" label="Organization" placeholder="Your company or consulting firm" value={organization} onChange={(e) => setOrganization(e.target.value)} />
        <Button onClick={handleSave} disabled={saving} size="sm">
          {saving ? "Saving..." : "Save changes"}
        </Button>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// 2. AI Preferences
// ---------------------------------------------------------------------------

function AiPreferencesSection({ preferences }: { preferences: Record<string, string> }) {
  const { showToast } = useToast();
  const [tone, setTone] = useState(preferences.tone ?? "balanced");
  const [detail, setDetail] = useState(preferences.detail_level ?? "standard");
  const [methodology, setMethodology] = useState(preferences.methodology ?? "none");
  const [customMethodology, setCustomMethodology] = useState(preferences.custom_methodology ?? "");
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ai_preferences: { tone, detail_level: detail, methodology, custom_methodology: customMethodology },
        }),
      });
      if (!res.ok) throw new Error();
      showToast("AI preferences saved.");
    } catch {
      showToast("Failed to save preferences.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section id="ai-preferences" data-section="ai-preferences">
      <SectionHeader title="AI Preferences" description="Customize how Shift generates outputs." />
      <div className="max-w-lg space-y-6">
        <RadioGroup
          label="Output tone"
          value={tone}
          onChange={setTone}
          options={[
            { value: "formal", label: "Formal", description: "Professional language suitable for executive audiences" },
            { value: "balanced", label: "Balanced", description: "Clear and human, appropriate for most situations" },
            { value: "direct", label: "Direct", description: "Concise, no hedging, gets to the point fast" },
          ]}
        />
        <RadioGroup
          label="Output detail level"
          value={detail}
          onChange={setDetail}
          options={[
            { value: "comprehensive", label: "Comprehensive", description: "Maximum detail in every section" },
            { value: "standard", label: "Standard", description: "Balanced depth, suitable for most projects" },
            { value: "brief", label: "Brief", description: "Key points only, minimal narrative" },
          ]}
        />
        <div>
          <label className="mb-1.5 block text-sm font-medium text-bone-100">Methodology alignment</label>
          <select
            value={methodology}
            onChange={(e) => setMethodology(e.target.value)}
            className="block w-full rounded border border-navy-700 bg-navy-800 px-3 py-2 text-sm text-bone-50 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
          >
            <option value="none" className="bg-navy-800">None</option>
            <option value="prosci_adkar" className="bg-navy-800">Prosci ADKAR</option>
            <option value="kotter_8step" className="bg-navy-800">Kotter 8-Step</option>
            <option value="mckinsey_influence" className="bg-navy-800">McKinsey Influence Model</option>
            <option value="custom" className="bg-navy-800">Custom</option>
          </select>
        </div>
        {methodology === "custom" && (
          <Textarea
            id="custom-methodology"
            label="Custom methodology notes"
            placeholder="Describe your methodology framework and how the AI should incorporate it"
            rows={3}
            value={customMethodology}
            onChange={(e) => setCustomMethodology(e.target.value)}
          />
        )}
        <Button onClick={handleSave} disabled={saving} size="sm">
          {saving ? "Saving..." : "Save preferences"}
        </Button>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// 3. Export Defaults
// ---------------------------------------------------------------------------

function ExportDefaultsSection({
  preferences,
  organization,
}: {
  preferences: Record<string, unknown>;
  organization: string;
}) {
  const { showToast } = useToast();
  const [format, setFormat] = useState((preferences.default_format as string) ?? "pdf");
  const [includeSummary, setIncludeSummary] = useState((preferences.include_summary as boolean) ?? true);
  const [includeHeatmap, setIncludeHeatmap] = useState((preferences.include_heatmap as boolean) ?? true);
  const [brandingName, setBrandingName] = useState((preferences.branding_name as string) ?? organization);
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    setSaving(true);
    try {
      const res = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          export_preferences: {
            default_format: format,
            include_summary: includeSummary,
            include_heatmap: includeHeatmap,
            branding_name: brandingName,
          },
        }),
      });
      if (!res.ok) throw new Error();
      showToast("Export defaults saved.");
    } catch {
      showToast("Failed to save export defaults.", "error");
    } finally {
      setSaving(false);
    }
  }

  return (
    <section id="export-defaults" data-section="export-defaults">
      <SectionHeader title="Export Defaults" description="Default settings for document exports." />
      <div className="max-w-lg space-y-4">
        <RadioGroup
          label="Default export format"
          value={format}
          onChange={setFormat}
          options={[
            { value: "pdf", label: "PDF", description: "" },
            { value: "docx", label: "Word (DOCX)", description: "" },
          ]}
        />
        <Toggle label="Include executive summary in exports" checked={includeSummary} onChange={setIncludeSummary} />
        <Toggle label="Include heat map in impact exports" checked={includeHeatmap} onChange={setIncludeHeatmap} />
        <Input
          id="branding-name"
          label="Organization name in export footer"
          value={brandingName}
          onChange={(e) => setBrandingName(e.target.value)}
        />
        <Button onClick={handleSave} disabled={saving} size="sm">
          {saving ? "Saving..." : "Save defaults"}
        </Button>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// 4. Data & Privacy
// ---------------------------------------------------------------------------

function DataPrivacySection() {
  const router = useRouter();
  const { showToast } = useToast();
  const [exporting, setExporting] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState("");
  const [deleting, setDeleting] = useState(false);

  async function handleExport() {
    setExporting(true);
    try {
      const res = await fetch("/api/export/user-data");
      if (!res.ok) throw new Error();
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `shift-data-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showToast("Data exported.");
    } catch {
      showToast("Export failed.", "error");
    } finally {
      setExporting(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      const supabase = createClient();
      // TODO V2: Delete auth.users row via Supabase Admin API
      // (requires server-side route with service role key).
      // Currently only profile + project data is deleted via CASCADE.
      // The auth record remains, which means the email cannot be
      // reused for a new account until the auth row is cleaned up.
      // Delete profile and projects (CASCADE handles everything)
      await supabase.from("profiles").delete().eq("id", (await supabase.auth.getUser()).data.user?.id ?? "");
      await supabase.auth.signOut();
      router.push("/");
    } catch {
      showToast("Failed to delete account.", "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <section id="data-privacy" data-section="data-privacy">
      <SectionHeader title="Data & Privacy" description="Your data ownership and privacy controls." />
      <div className="max-w-lg space-y-6">
        <div className="space-y-2 text-sm text-bone-200">
          <p>
            Shift tracks which sections you edit most frequently to improve AI
            output quality. We never store or read the content of your edits.
          </p>
          <p>
            Your project data is yours. We don&apos;t use it to train models or
            improve outputs for other users.
          </p>
        </div>

        <Button variant="secondary" size="sm" onClick={handleExport} disabled={exporting}>
          {exporting ? "Exporting..." : "Export your data"}
        </Button>

        <div className="rounded border border-red-500/30 p-4">
          <h3 className="text-sm font-medium text-red-500">Delete account</h3>
          <p className="mt-1 text-xs text-bone-200">
            This permanently deletes your account, all projects, and all generated content. This cannot be undone.
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-3 border-red-500/30 text-red-500 hover:bg-red-500/10"
            onClick={() => setShowDeleteModal(true)}
          >
            Delete account
          </Button>
        </div>
      </div>

      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/70">
          <div className="w-full max-w-sm rounded border border-navy-700 bg-navy-800 p-6 shadow-xl">
            <h3 className="text-sm font-medium text-bone-50">Delete your account?</h3>
            <p className="mt-2 text-xs text-bone-200">Type DELETE to confirm.</p>
            <input
              type="text"
              value={deleteConfirm}
              onChange={(e) => setDeleteConfirm(e.target.value)}
              placeholder="DELETE"
              className="mt-3 block w-full rounded border border-navy-700 bg-navy-900 px-3 py-2 text-sm text-bone-50 placeholder:text-bone-200/30 focus:border-red-500 focus:outline-none focus:ring-1 focus:ring-red-500"
            />
            <div className="mt-4 flex justify-end gap-2">
              <Button variant="ghost" size="sm" onClick={() => { setShowDeleteModal(false); setDeleteConfirm(""); }}>
                Cancel
              </Button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleteConfirm !== "DELETE" || deleting}
                className="rounded bg-red-500 px-4 py-1.5 text-sm font-medium text-white hover:bg-red-500/80 disabled:pointer-events-none disabled:opacity-50"
              >
                {deleting ? "Deleting..." : "Delete permanently"}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// 5. Keyboard Shortcuts
// ---------------------------------------------------------------------------

function ShortcutsSection() {
  // TODO: Implement actual keyboard shortcut listeners
  const shortcuts = [
    { key: "N", action: "New project" },
    { key: "P", action: "Projects list" },
    { key: "/", action: "Search projects" },
    { key: "Esc", action: "Close modal / go back" },
  ];

  return (
    <section id="shortcuts" data-section="shortcuts">
      <SectionHeader title="Keyboard Shortcuts" description="Quick navigation reference." />
      <div className="max-w-lg">
        <div className="overflow-hidden rounded border border-navy-700">
          {shortcuts.map((s, i) => (
            <div key={i} className="flex items-center justify-between border-b border-navy-700/50 px-4 py-2.5 last:border-b-0">
              <span className="text-sm text-bone-200">{s.action}</span>
              <kbd className="rounded bg-navy-700 px-2 py-0.5 font-mono text-xs text-bone-100">{s.key}</kbd>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// 6. API Access
// ---------------------------------------------------------------------------

function ApiAccessSection() {
  return (
    <section id="api-access" data-section="api-access">
      <SectionHeader title="API Access" description="Integrate Shift with your tools." />
      <div className="max-w-lg rounded border border-navy-700 bg-navy-800/50 px-5 py-6 text-center">
        <p className="text-sm text-bone-200">
          API access is coming soon. You&apos;ll be able to integrate Shift with
          your existing tools and automate change management workflows.
        </p>
        <a
          href="mailto:hello@joelpeter.me?subject=Shift API Waitlist"
          className="mt-4 inline-block rounded bg-amber-500 px-4 py-2 text-sm font-medium text-navy-950 hover:bg-amber-600"
        >
          Join the waitlist
        </a>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Shared sub-components
// ---------------------------------------------------------------------------

function SectionHeader({ title, description }: { title: string; description: string }) {
  return (
    <div className="mb-5">
      <h2 className="text-lg font-semibold text-bone-50">{title}</h2>
      <p className="mt-0.5 text-sm text-bone-200">{description}</p>
    </div>
  );
}

function RadioGroup({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string; description: string }[];
}) {
  return (
    <div>
      <p className="mb-2 text-sm font-medium text-bone-100">{label}</p>
      <div className="space-y-2">
        {options.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`block w-full rounded border p-3 text-left transition-colors ${
              value === opt.value
                ? "border-amber-500 bg-amber-500/10"
                : "border-navy-700 bg-navy-800 hover:border-navy-700/80"
            }`}
          >
            <p className={`text-sm font-medium ${value === opt.value ? "text-amber-500" : "text-bone-100"}`}>
              {opt.label}
            </p>
            {opt.description && (
              <p className="mt-0.5 text-xs text-bone-200">{opt.description}</p>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <label className="flex items-center justify-between">
      <span className="text-sm text-bone-100">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-5 w-9 rounded-full transition-colors ${
          checked ? "bg-amber-500" : "bg-navy-700"
        }`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
            checked ? "left-[18px]" : "left-0.5"
          }`}
        />
      </button>
    </label>
  );
}
