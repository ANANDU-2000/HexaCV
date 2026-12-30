/** Phone navigation: four core workspaces + a More sheet for automation, tools, billing & settings. */
import { menuFor, sectionFor, type MenuEntry } from "@/lib/nav";
import { CAREER_TOOLS } from "@/lib/careerTools";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/shared/ui/sheet";
import { Briefcase, CreditCard, FileText, House, MoreHorizontal, Send, Settings, Zap, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "wouter";

const tabs: { icon: LucideIcon; label: string; path: string; menu: MenuEntry }[] = [
  { icon: House, label: "Home", path: "/dashboard", menu: "home" },
  { icon: Briefcase, label: "Jobs", path: "/jobs", menu: "jobs" },
  { icon: Send, label: "Apps", path: "/applications", menu: "applications" },
  { icon: FileText, label: "My CV", path: "/cv", menu: "cv" },
];

const MORE_ITEMS: { icon: LucideIcon; label: string; path: string; menu: MenuEntry }[] = [
  { icon: Zap, label: "Auto Apply", path: "/auto-apply", menu: "autoApply" },
  ...CAREER_TOOLS.map(t => ({ icon: t.icon, label: t.label, path: t.href, menu: t.section as MenuEntry })),
  { icon: CreditCard, label: "Plan & billing", path: "/dashboard/billing", menu: "billing" },
  { icon: Settings, label: "Settings", path: "/dashboard/settings", menu: "settings" },
];

export function BottomNav() {
  const [location] = useLocation();
  const [open, setOpen] = useState(false);
  const current = menuFor(sectionFor(location));
  const onMore = MORE_ITEMS.some(item => item.menu === current);

  return (
    <nav
      aria-label="Main"
      className="fixed bottom-0 left-0 right-0 z-50 h-16 border-t border-border bg-card/95 backdrop-blur pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex h-full items-center px-1">
        {tabs.map(tab => {
          const active = tab.menu === current;
          return (
            <Link
              key={tab.path}
              href={tab.path}
              aria-current={active ? "page" : undefined}
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-0.5 no-underline"
            >
              <tab.icon strokeWidth={active ? 2 : 1.65} className={cn("h-5 w-5", active ? "text-primary" : "text-muted-foreground")} />
              <span className={cn("text-[11px] leading-tight", active ? "font-semibold text-primary" : "text-muted-foreground")}>
                {tab.label}
              </span>
            </Link>
          );
        })}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <button
              type="button"
              aria-label="More navigation"
              className="flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-0.5"
            >
              <MoreHorizontal strokeWidth={onMore ? 2 : 1.65} className={cn("h-5 w-5", onMore ? "text-primary" : "text-muted-foreground")} />
              <span className={cn("text-[11px] leading-tight", onMore ? "font-semibold text-primary" : "text-muted-foreground")}>
                More
              </span>
            </button>
          </SheetTrigger>
          <SheetContent side="bottom" className="rounded-t-2xl px-4 pb-8 pt-4">
            <SheetTitle className="mb-3 text-base font-semibold">Workspace &amp; tools</SheetTitle>
            <ul className="divide-y divide-[color:var(--border-subtle)]">
              {MORE_ITEMS.map(item => {
                const active = item.menu === current;
                return (
                  <li key={item.path}>
                    <Link
                      href={item.path}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "flex min-h-12 items-center gap-3 rounded-lg px-2 text-sm no-underline",
                        active ? "bg-[color:var(--primary-soft)] font-medium text-[color:var(--primary-dark)]" : "text-foreground hover:bg-muted"
                      )}
                    >
                      <item.icon className={cn("h-4 w-4", active ? "text-primary" : "text-muted-foreground")} aria-hidden />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </SheetContent>
        </Sheet>
      </div>
    </nav>
  );
}
