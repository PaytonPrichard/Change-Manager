import { useState, useRef, useCallback, type DragEvent, type ChangeEvent } from "react";
import Papa from "papaparse";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { useProjectStore } from "@/stores/project-store";
import type { CreateOrgRole, OrgLevel } from "@/types";

const ORG_LEVELS: OrgLevel[] = ["executive", "senior", "middle", "frontline"];

// ---------------------------------------------------------------------------
// Step 3 root
// ---------------------------------------------------------------------------

export function Step3() {
  const [tab, setTab] = useState<"upload" | "manual">("manual");
  const roles = useProjectStore((s) => s.roles);

  const totalPeople = roles.reduce((sum, r) => sum + r.headcount, 0);

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-xl font-semibold text-bone-50">
          Who&apos;s affected?
        </h2>
        <p className="mt-1 text-sm text-bone-200">
          Define the roles and personas impacted by this change.
        </p>
      </div>

      {/* Tab switcher */}
      <div className="flex gap-1 rounded bg-navy-800 p-1">
        <TabButton active={tab === "upload"} onClick={() => setTab("upload")}>
          Upload CSV
        </TabButton>
        <TabButton active={tab === "manual"} onClick={() => setTab("manual")}>
          Add manually
        </TabButton>
      </div>

      {tab === "upload" ? <CsvUploadTab /> : <ManualEntryTab />}

      {/* Summary */}
      {roles.length > 0 && (
        <div className="rounded border border-navy-700 bg-navy-800/50 px-4 py-3 text-sm text-bone-200">
          {roles.length} {roles.length === 1 ? "role" : "roles"} added.{" "}
          {totalPeople.toLocaleString()} total people affected.
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Tab button
// ---------------------------------------------------------------------------

function TabButton({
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
      className={`flex-1 rounded px-3 py-1.5 text-sm font-medium transition-colors ${
        active
          ? "bg-navy-700 text-bone-50"
          : "text-bone-200 hover:text-bone-100"
      }`}
    >
      {children}
    </button>
  );
}

// ---------------------------------------------------------------------------
// CSV upload tab
// ---------------------------------------------------------------------------

interface CsvError {
  row: number;
  message: string;
}

function CsvUploadTab() {
  const { addRole } = useProjectStore();
  const roles = useProjectStore((s) => s.roles);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);
  const [errors, setErrors] = useState<CsvError[]>([]);
  const [parsed, setParsed] = useState(false);

  const handleFile = useCallback(
    (file: File) => {
      setErrors([]);
      setParsed(false);

      Papa.parse(file, {
        header: true,
        skipEmptyLines: true,
        complete(results) {
          const rowErrors: CsvError[] = [];
          const newRoles: CreateOrgRole[] = [];

          results.data.forEach((raw: unknown, i: number) => {
            const row = raw as Record<string, string>;
            const rowNum = i + 2; // 1-indexed + header row

            const title = (row.title ?? "").trim();
            const department = (row.department ?? "").trim();
            const levelRaw = (row.level ?? "").trim().toLowerCase();
            const headcountRaw = (row.headcount ?? "").trim();

            if (!title) {
              rowErrors.push({ row: rowNum, message: "Missing title" });
              return;
            }
            if (!department) {
              rowErrors.push({ row: rowNum, message: "Missing department" });
              return;
            }

            const level = levelRaw as OrgLevel;
            if (!ORG_LEVELS.includes(level)) {
              rowErrors.push({
                row: rowNum,
                message: `Invalid level "${levelRaw}". Expected: ${ORG_LEVELS.join(", ")}`,
              });
              return;
            }

            const headcount = parseInt(headcountRaw, 10);
            if (isNaN(headcount) || headcount < 1) {
              rowErrors.push({
                row: rowNum,
                message: `Invalid headcount "${headcountRaw}"`,
              });
              return;
            }

            newRoles.push({
              title,
              department,
              level,
              headcount,
              current_tools: [],
              current_processes: "",
              metadata: {},
            });
          });

          setErrors(rowErrors);
          setParsed(true);
          newRoles.forEach((r) => addRole(r));
        },
      });
    },
    [addRole]
  );

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file && file.name.endsWith(".csv")) handleFile(file);
  }

  function onFileSelect(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
    e.target.value = "";
  }

  return (
    <div className="space-y-4">
      {/* Drop zone */}
      <button
        type="button"
        onClick={() => fileInputRef.current?.click()}
        onDrop={onDrop}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        className={`flex w-full flex-col items-center gap-2 rounded border-2 border-dashed px-6 py-10 text-center transition-colors ${
          dragOver
            ? "border-amber-500 bg-amber-500/5"
            : "border-navy-700 hover:border-bone-200/30"
        }`}
      >
        <UploadIcon className="h-8 w-8 text-bone-200/50" />
        <p className="text-sm text-bone-200">
          Drag and drop a .csv file, or click to browse
        </p>
        <p className="text-xs text-bone-200/50">
          Columns: title, department, level, headcount
        </p>
      </button>
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv"
        className="hidden"
        onChange={onFileSelect}
      />

      {/* Errors */}
      {errors.length > 0 && (
        <div className="space-y-1 rounded border border-red-500/30 bg-red-500/5 p-4">
          <p className="text-sm font-medium text-red-500">
            {errors.length} {errors.length === 1 ? "row" : "rows"} skipped
          </p>
          {errors.map((err, i) => (
            <p key={i} className="text-xs text-red-500/80">
              Row {err.row}: {err.message}
            </p>
          ))}
        </div>
      )}

      {/* Parsed success indicator */}
      {parsed && errors.length === 0 && roles.length > 0 && (
        <p className="text-sm text-green-500">
          Parsed successfully. {roles.length} roles imported.
        </p>
      )}

      {/* Editable table of current roles */}
      {roles.length > 0 && <RolesTable />}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Manual entry tab
// ---------------------------------------------------------------------------

function ManualEntryTab() {
  const { roles, addRole } = useProjectStore();
  const changeType = useProjectStore((s) => s.step1.changeType);
  const projectDesc = useProjectStore((s) => s.step1.description);

  // AI role parsing
  const [nlInput, setNlInput] = useState("");
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  // Headcount distribution
  const [totalOrgSize, setTotalOrgSize] = useState("");
  const [distributing, setDistributing] = useState(false);
  const [distributeError, setDistributeError] = useState<string | null>(null);

  const addedTitles = new Set(roles.map((r) => r.title.toLowerCase()));
  const hasBlankHeadcount = roles.some(
    (r) => !r.headcount || r.headcount <= 1
  );

  async function handleParseRoles() {
    if (!nlInput.trim()) return;
    setParsing(true);
    setParseError(null);

    try {
      const res = await fetch("/api/ai/parse-roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: nlInput,
          projectContext: projectDesc,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? "Failed to parse roles");
      }

      const { roles: parsed } = await res.json();
      for (const role of parsed as { title: string; department: string; level: string; headcount: number; estimated?: boolean }[]) {
        addRole({
          title: role.title,
          department: role.department,
          level: (role.level as OrgLevel) || "middle",
          headcount: role.headcount || 1,
          current_tools: [],
          current_processes: "",
          metadata: role.estimated ? { headcount_estimated: true } : {},
        });
      }
      setNlInput("");
    } catch (err) {
      setParseError(err instanceof Error ? err.message : "Failed");
    } finally {
      setParsing(false);
    }
  }

  function handleAddChip(chip: RoleChip) {
    addRole({
      title: chip.title,
      department: chip.department,
      level: chip.level,
      headcount: 0,
      current_tools: [],
      current_processes: "",
      metadata: {},
    });
  }

  function handleAddBlank() {
    addRole({
      title: "",
      department: "",
      level: "middle",
      headcount: 1,
      current_tools: [],
      current_processes: "",
      metadata: {},
    });
  }

  async function handleDistribute() {
    const total = parseInt(totalOrgSize, 10);
    if (!total || total < 1 || roles.length === 0) return;

    setDistributing(true);
    try {
      const res = await fetch("/api/ai/parse-roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          description: "distribute headcount",
          mode: "distribute",
          totalHeadcount: total,
          roleTitles: roles.map((r) => r.title || "Unknown role"),
        }),
      });

      if (!res.ok) throw new Error("Distribution failed");

      const { distribution } = await res.json();
      const store = useProjectStore.getState();
      for (let i = 0; i < roles.length && i < (distribution as { headcount: number }[]).length; i++) {
        store.updateRole(i, {
          headcount: (distribution as { headcount: number }[])[i].headcount,
        });
      }
      setTotalOrgSize("");
    } catch (err) {
      setDistributeError(err instanceof Error ? err.message : "Distribution failed. Try again.");
    } finally {
      setDistributing(false);
    }
  }

  const chips = ROLE_TEMPLATES[changeType] ?? ROLE_TEMPLATES.mixed;

  return (
    <div className="space-y-5">
      {/* 1. AI role parsing */}
      <div>
        <label className="mb-1.5 block text-sm font-medium text-bone-100">
          Describe who&apos;s affected
        </label>
        <div className="flex gap-2">
          <input
            value={nlInput}
            onChange={(e) => setNlInput(e.target.value)}
            placeholder="e.g., finance teams across 12 offices, about 85 analysts and 12 directors, plus IT support staff"
            className="flex-1 rounded border border-navy-700 bg-navy-800 px-3 py-2 text-sm text-bone-50 placeholder:text-bone-200/40 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={handleParseRoles}
            disabled={parsing || !nlInput.trim()}
            className="shrink-0"
          >
            {parsing ? "Parsing..." : "Generate roles"}
          </Button>
        </div>
        {parseError && (
          <p className="mt-1 text-xs text-red-500">{parseError}</p>
        )}
      </div>

      {/* 2. Role template chips */}
      <div>
        <p className="mb-2 text-xs text-bone-200/60">
          Common roles for {changeType} transformations:
        </p>
        <div className="flex flex-wrap gap-2">
          {chips.map((chip) => {
            const added = addedTitles.has(chip.title.toLowerCase());
            return (
              <button
                key={chip.title}
                type="button"
                onClick={() => !added && handleAddChip(chip)}
                disabled={added}
                className={`rounded border px-3 py-1 text-xs transition-colors ${
                  added
                    ? "border-green-500/30 bg-green-500/10 text-green-500"
                    : "border-navy-700 text-bone-200 hover:border-amber-500 hover:text-amber-500"
                }`}
              >
                {added ? "✓ " : "+ "}
                {chip.title}
              </button>
            );
          })}
        </div>
      </div>

      {/* Roles table */}
      {roles.length > 0 && <RolesTable />}

      <Button variant="secondary" size="sm" onClick={handleAddBlank}>
        + Add role manually
      </Button>

      {/* 3. Headcount distributor */}
      {roles.length > 0 && hasBlankHeadcount && (
        <div className="rounded border border-navy-700 bg-navy-800/50 px-4 py-3">
          <p className="text-xs text-bone-200">
            Some roles have no headcount. Enter your total org size and Shift will distribute.
          </p>
          <div className="mt-2 flex gap-2">
            <input
              type="number"
              min={1}
              value={totalOrgSize}
              onChange={(e) => setTotalOrgSize(e.target.value)}
              placeholder="Total people in scope"
              className="w-48 rounded border border-navy-700 bg-navy-800 px-3 py-1.5 text-sm text-bone-50 placeholder:text-bone-200/40 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500"
            />
            <Button
              variant="secondary"
              size="sm"
              onClick={handleDistribute}
              disabled={distributing || !totalOrgSize}
            >
              {distributing ? "Distributing..." : "Distribute"}
            </Button>
          </div>
          {distributeError && (
            <p className="mt-1 text-xs text-red-500">{distributeError}</p>
          )}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Role template chips by change type
// ---------------------------------------------------------------------------

interface RoleChip {
  title: string;
  department: string;
  level: OrgLevel;
}

const ROLE_TEMPLATES: Record<string, RoleChip[]> = {
  technology: [
    { title: "IT Director", department: "IT", level: "senior" },
    { title: "IT Support Specialist", department: "IT", level: "frontline" },
    { title: "System Administrator", department: "IT", level: "middle" },
    { title: "Business Analyst", department: "IT", level: "middle" },
    { title: "Project Manager", department: "PMO", level: "middle" },
    { title: "Training Coordinator", department: "HR", level: "middle" },
    { title: "Data Migration Lead", department: "IT", level: "senior" },
    { title: "End User Representative", department: "Operations", level: "frontline" },
  ],
  structure: [
    { title: "Division Head", department: "Leadership", level: "executive" },
    { title: "Department Manager", department: "Operations", level: "senior" },
    { title: "Team Lead", department: "Operations", level: "middle" },
    { title: "HR Business Partner", department: "Human Resources", level: "middle" },
    { title: "Affected Staff", department: "Various", level: "frontline" },
    { title: "Executive Sponsor", department: "Leadership", level: "executive" },
    { title: "Communications Lead", department: "Corporate Comms", level: "middle" },
    { title: "Change Manager", department: "PMO", level: "senior" },
  ],
  process: [
    { title: "Process Owner", department: "Operations", level: "senior" },
    { title: "Frontline Staff", department: "Operations", level: "frontline" },
    { title: "Quality Manager", department: "Quality", level: "middle" },
    { title: "Operations Manager", department: "Operations", level: "senior" },
    { title: "Compliance Officer", department: "Legal", level: "middle" },
    { title: "Training Lead", department: "HR", level: "middle" },
    { title: "Department Head", department: "Operations", level: "senior" },
    { title: "Systems Analyst", department: "IT", level: "middle" },
  ],
  mixed: [
    { title: "Executive Sponsor", department: "Leadership", level: "executive" },
    { title: "Department Head", department: "Operations", level: "senior" },
    { title: "IT Director", department: "IT", level: "senior" },
    { title: "HR Business Partner", department: "Human Resources", level: "middle" },
    { title: "Process Owner", department: "Operations", level: "senior" },
    { title: "Frontline Staff", department: "Operations", level: "frontline" },
    { title: "Project Manager", department: "PMO", level: "middle" },
    { title: "Training Coordinator", department: "HR", level: "middle" },
  ],
};

// ---------------------------------------------------------------------------
// Shared editable roles table
// ---------------------------------------------------------------------------

function RolesTable() {
  const { roles, updateRole, removeRole } = useProjectStore();

  return (
    <div className="overflow-x-auto rounded border border-navy-700">
      <table className="w-full text-left text-sm">
        <thead>
          <tr className="border-b border-navy-700 bg-navy-800 text-xs font-medium uppercase tracking-wider text-bone-200">
            <th className="px-3 py-2">Title</th>
            <th className="px-3 py-2">Department</th>
            <th className="px-3 py-2">Level</th>
            <th className="px-3 py-2 text-right">Headcount</th>
            <th className="w-10 px-3 py-2" />
          </tr>
        </thead>
        <tbody>
          {roles.map((role, i) => (
            <tr
              key={i}
              className="border-b border-navy-700/50 last:border-b-0"
            >
              <td className="px-1 py-1">
                <input
                  value={role.title}
                  onChange={(e) => updateRole(i, { title: e.target.value })}
                  placeholder="Role title"
                  className="w-full rounded bg-transparent px-2 py-1 text-sm text-bone-50 placeholder:text-bone-200/30 focus:bg-navy-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
              </td>
              <td className="px-1 py-1">
                <input
                  value={role.department}
                  onChange={(e) =>
                    updateRole(i, { department: e.target.value })
                  }
                  placeholder="Department"
                  className="w-full rounded bg-transparent px-2 py-1 text-sm text-bone-50 placeholder:text-bone-200/30 focus:bg-navy-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
              </td>
              <td className="px-1 py-1">
                <select
                  value={role.level}
                  onChange={(e) =>
                    updateRole(i, { level: e.target.value as OrgLevel })
                  }
                  className="w-full rounded border-none bg-transparent px-2 py-1 text-sm text-bone-50 focus:bg-navy-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                >
                  {ORG_LEVELS.map((l) => (
                    <option key={l} value={l} className="bg-navy-800">
                      {l.charAt(0).toUpperCase() + l.slice(1)}
                    </option>
                  ))}
                </select>
              </td>
              <td className="px-1 py-1">
                <input
                  type="number"
                  min={1}
                  value={role.headcount}
                  onChange={(e) =>
                    updateRole(i, {
                      headcount: Math.max(1, parseInt(e.target.value, 10) || 1),
                    })
                  }
                  className="w-full rounded bg-transparent px-2 py-1 text-right text-sm text-bone-50 focus:bg-navy-800 focus:outline-none focus:ring-1 focus:ring-amber-500"
                />
              </td>
              <td className="px-1 py-1 text-center">
                <button
                  type="button"
                  onClick={() => removeRole(i)}
                  className="rounded p-1 text-bone-200/50 hover:bg-navy-700 hover:text-red-500"
                  aria-label="Remove role"
                >
                  <XIcon className="h-3.5 w-3.5" />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Icons
// ---------------------------------------------------------------------------

function UploadIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M12 5v10M7 10l5-5 5 5" />
      <path d="M4 15v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" />
    </svg>
  );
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
