/** Phone tabs: the same five entries as the sidebar. */
import { menuFor, sectionFor, type MenuEntry } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { Briefcase, FileText, House, Send, Settings, type LucideIcon } from "lucide-react";
import { Link, useLocation } from "wouter";

const tabs: { icon: LucideIcon; label: string; path: string; menu: MenuEntry }[] = [
  { icon: House, label: "Home", path: "/dashboard", menu: "home" },
  { icon: Briefcase, label: "Find Jobs", path: "/jobs", menu: "jobs" },
  { icon: Send, label: "Applications", path: "/applications", menu: "applications" },
  { icon: FileText, label: "My CV", path: "/cv", menu: "cv" },
  { icon: Settings, label: "Settings", path: "/dashboard/settings", menu: "settings" },
];

export function BottomNav() {
  const [location] = useLocation();
  const current = menuFor(sectionFor(location));

  return (
    <nav
      aria-label="Main"
      className="fixed bottom-0 left-0 right-0 z-50 h-16 border-t border-border bg-card pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex h-full items-center px-2">
        {tabs.map(tab => {
          const active = tab.menu === current;
          return (
            <Link
              key={tab.path}
              href={tab.path}
              aria-current={active ? "page" : undefined}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-0.5 no-underline"
            >
              <tab.icon strokeWidth={active ? 2 : 1.5} className={cn("h-6 w-6", active ? "text-primary" : "text-muted-foreground")} />
              <span className={cn("whitespace-nowrap text-xs leading-tight tracking-tight", active ? "font-semibold text-primary" : "text-muted-foreground")}>
                {tab.label}
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
