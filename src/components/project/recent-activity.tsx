"use client";

import Link from "next/link";

export interface ActivityItem {
  type: "impact" | "communication" | "edit" | "regeneration";
  description: string;
  timestamp: string;
  href?: string;
}

interface Props {
  projectId: string;
  activities: ActivityItem[];
}

const TYPE_ICONS: Record<string, { icon: string; color: string }> = {
  impact: { icon: "◉", color: "text-green-500" },
  communication: { icon: "◈", color: "text-amber-500" },
  edit: { icon: "✎", color: "text-bone-200" },
  regeneration: { icon: "↻", color: "text-amber-500" },
};

export function RecentActivity({ projectId, activities }: Props) {
  if (activities.length === 0) {
    return (
      <div className="rounded border border-navy-700 bg-navy-800 p-4">
        <h3 className="text-sm font-medium text-bone-50">Recent Activity</h3>
        <p className="mt-3 text-sm text-bone-200/50">No activity yet.</p>
      </div>
    );
  }

  return (
    <div className="rounded border border-navy-700 bg-navy-800 p-4">
      <h3 className="mb-3 text-sm font-medium text-bone-50">Recent Activity</h3>
      <div className="space-y-2">
        {activities.map((item, i) => {
          const { icon, color } = TYPE_ICONS[item.type] ?? TYPE_ICONS.edit;
          const content = (
            <div className="flex items-start gap-2.5 rounded px-2 py-1.5 transition-colors hover:bg-navy-700/50">
              <span className={`mt-0.5 text-xs ${color}`}>{icon}</span>
              <div className="min-w-0 flex-1">
                <p className="text-xs text-bone-100 line-clamp-1">{item.description}</p>
                <p className="text-xs text-bone-200/40">{relativeTime(item.timestamp)}</p>
              </div>
            </div>
          );

          if (item.href) {
            return <Link key={i} href={item.href}>{content}</Link>;
          }
          return <div key={i}>{content}</div>;
        })}
      </div>
    </div>
  );
}

function relativeTime(iso: string): string {
  try {
    const diffMs = Date.now() - new Date(iso).getTime();
    const diffMin = Math.floor(diffMs / 60000);
    const diffHr = Math.floor(diffMs / 3600000);
    const diffDay = Math.floor(diffMs / 86400000);
    if (diffMin < 1) return "Just now";
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffHr < 24) return `${diffHr}h ago`;
    if (diffDay < 30) return `${diffDay}d ago`;
    return new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  } catch {
    return "";
  }
}
