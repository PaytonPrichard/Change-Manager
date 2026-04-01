"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const navigation = [
  { name: "Projects", href: "/projects", icon: ProjectsIcon },
  { name: "Templates", href: "/templates", icon: TemplatesIcon },
  { name: "Analytics", href: "/analytics", icon: AnalyticsIcon },
  { name: "Settings", href: "/settings", icon: SettingsIcon },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="fixed inset-y-0 left-0 flex w-60 flex-col bg-navy-950">
      <div className="flex h-14 items-center border-b border-navy-700 px-5">
        <Link href="/projects" className="text-lg font-semibold tracking-tight text-bone-50">
          Shift
        </Link>
      </div>

      <nav className="flex-1 px-3 py-4">
        {/* New Project quick action */}
        <Link
          href="/projects/new"
          className="mb-4 flex items-center gap-2 rounded bg-amber-500 px-3 py-2 text-sm font-medium text-navy-950 transition-colors hover:bg-amber-600"
        >
          <PlusIcon className="h-4 w-4" />
          New Project
        </Link>

        {/* Project context indicator */}
        {isProjectRoute(pathname) && (
          <Link
            href="/projects"
            className="mb-3 flex items-center gap-2 rounded bg-navy-800 px-3 py-2 text-xs text-bone-200 hover:text-bone-50"
          >
            <ArrowLeftIcon className="h-3 w-3" />
            Back to Projects
          </Link>
        )}

        <div className="space-y-1">
          {navigation.map((item) => {
            const active = isActive(item.href, pathname);

            return (
              <NavItem key={item.href} href={item.href} icon={item.icon} active={active}>
                {item.name}
              </NavItem>
            );
          })}
        </div>
      </nav>

      <div className="border-t border-navy-700 px-4 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-navy-700 text-xs font-medium text-bone-100">
            U
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-bone-100">User</p>
            <p className="truncate text-xs text-bone-200">user@example.com</p>
          </div>
        </div>
      </div>
    </aside>
  );
}

function isProjectRoute(pathname: string): boolean {
  return /^\/projects\/[^/]+/.test(pathname) && !pathname.endsWith("/new");
}

function isActive(href: string, pathname: string): boolean {
  return pathname.startsWith(href);
}

function NavItem({
  href,
  icon: Icon,
  active,
  children,
}: {
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
  children: React.ReactNode;
}) {
  return (
    <Link
      href={href}
      className={`flex items-center gap-3 rounded px-3 py-2 text-sm transition-colors ${
        active
          ? "bg-navy-800 text-amber-500"
          : "text-bone-200 hover:bg-navy-800 hover:text-bone-50"
      }`}
    >
      <Icon className="h-4 w-4 shrink-0" />
      {children}
    </Link>
  );
}

// ---------------------------------------------------------------------------
// Icons
// ---------------------------------------------------------------------------

function ArrowLeftIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M10 3L5 8l5 5" />
    </svg>
  );
}

function PlusIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
      <line x1="8" y1="3" x2="8" y2="13" />
      <line x1="3" y1="8" x2="13" y2="8" />
    </svg>
  );
}

function ProjectsIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="1" y="1" width="6" height="6" rx="1" />
      <rect x="9" y="1" width="6" height="6" rx="1" />
      <rect x="1" y="9" width="6" height="6" rx="1" />
      <rect x="9" y="9" width="6" height="6" rx="1" />
    </svg>
  );
}

function AnalyticsIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M2 14V8M6 14V5M10 14V9M14 14V3" strokeLinecap="round" />
    </svg>
  );
}

function TemplatesIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="2" y="2" width="12" height="12" rx="1" />
      <path d="M2 6h12M6 6v8" />
    </svg>
  );
}

function SettingsIcon({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="8" cy="8" r="2.5" />
      <path d="M8 1v2M8 13v2M1 8h2M13 8h2M2.9 2.9l1.4 1.4M11.7 11.7l1.4 1.4M13.1 2.9l-1.4 1.4M4.3 11.7l-1.4 1.4" />
    </svg>
  );
}
