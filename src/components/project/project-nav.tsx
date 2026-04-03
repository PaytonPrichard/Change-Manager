"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

interface Props {
  projectId: string;
  projectName: string;
}

const tabs = [
  { label: "Overview", path: "" },
  { label: "Impacts", path: "/impacts" },
  { label: "Communications", path: "/comms" },
  { label: "Playbook", path: "/playbook" },
  { label: "Settings", path: "/settings" },
];

export function ProjectNav({ projectId, projectName }: Props) {
  const pathname = usePathname();
  const base = `/projects/${projectId}`;

  return (
    <div className="mb-6">
      {/* Breadcrumb */}
      <div className="mb-4 flex items-center gap-1.5 text-sm text-bone-200">
        <Link href="/projects" className="hover:text-bone-50">
          Projects
        </Link>
        <span className="text-bone-200/40">/</span>
        <span className="text-bone-50">{projectName}</span>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-navy-700">
        {tabs.map((tab) => {
          const href = `${base}${tab.path}`;
          const active =
            tab.path === ""
              ? pathname === base
              : pathname.startsWith(href);

          return (
            <Link
              key={tab.path}
              href={href}
              className={`border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
                active
                  ? "border-amber-500 text-amber-500"
                  : "border-transparent text-bone-200 hover:text-bone-50"
              }`}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
