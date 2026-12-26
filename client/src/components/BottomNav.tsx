/** Phone tabs: Today, Jobs, Auto Apply, Applications and Me. */
import { useAuth } from "@/_core/hooks/useAuth";
import { getLoginUrl } from "@/const";
import { sectionFor, type Section } from "@/lib/nav";
import { cn } from "@/lib/utils";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/shared/ui/sheet";
import {
  Bookmark,
  Briefcase,
  CreditCard,
  FileText,
  House,
  LogIn,
  LogOut,
  MessageCircle,
  Mic,
  Sparkles,
  Target,
  Send,
  Settings,
  ShieldCheck,
  UserRound,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useState } from "react";
import { Link, useLocation } from "wouter";

type Item = { icon: LucideIcon; label: string; path: string; section: Section };

const tabs: Item[] = [
  { icon: House, label: "Today", path: "/dashboard", section: "today" },
  { icon: Briefcase, label: "Jobs", path: "/jobs", section: "jobs" },
  { icon: Zap, label: "Auto Apply", path: "/auto-apply", section: "autoApply" },
  { icon: Send, label: "Applications", path: "/applications", section: "applications" },
];

const meItems: Item[] = [
  { icon: FileText, label: "CV", path: "/cv", section: "cv" },
  { icon: UserRound, label: "Career profile", path: "/profile", section: "profile" },
  { icon: Sparkles, label: "Recommended", path: "/recommended", section: "recommended" },
  { icon: Target, label: "Career gaps", path: "/gaps", section: "gaps" },
  { icon: Mic, label: "Interview practice", path: "/interview", section: "interview" },
  { icon: MessageCircle, label: "Assistant", path: "/assistant", section: "assistant" },
  { icon: Bookmark, label: "Saved jobs", path: "/saved", section: "saved" },
  { icon: CreditCard, label: "Plan & billing", path: "/dashboard/billing", section: "billing" },
  { icon: Settings, label: "Settings", path: "/dashboard/settings", section: "settings" },
  { icon: ShieldCheck, label: "Admin", path: "/admin", section: "admin" },
];

const tabClass = "flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-0.5 no-underline";

export function BottomNav() {
  const [open, setOpen] = useState(false);
  const [location] = useLocation();
  const { user, logout } = useAuth();
  const section = sectionFor(location);
  const inMe = meItems.some(item => item.section === section);
  const row = "flex min-h-12 w-full items-center gap-3 rounded-lg px-3 text-left text-sm text-foreground no-underline hover:bg-muted";

  return (
    <nav
      aria-label="Main"
      className="fixed bottom-0 left-0 right-0 z-50 h-16 border-t border-border bg-card pb-[env(safe-area-inset-bottom)]"
    >
      <div className="flex h-full items-center px-2">
        {tabs.map(tab => {
          const active = tab.section === section;
          return (
            <Link key={tab.path} href={tab.path} aria-current={active ? "page" : undefined} className={tabClass}>
              <tab.icon strokeWidth={active ? 2 : 1.5} className={cn("h-6 w-6", active ? "text-primary" : "text-muted-foreground")} />
              <span className={cn("text-[11px] leading-tight", active ? "font-semibold text-primary" : "text-muted-foreground")}>
                {tab.label}
              </span>
            </Link>
          );
        })}

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger asChild>
            <button type="button" className={tabClass}>
              <UserRound strokeWidth={inMe ? 2 : 1.5} className={cn("h-6 w-6", inMe ? "text-primary" : "text-muted-foreground")} />
              <span className={cn("text-[11px] leading-tight", inMe ? "font-semibold text-primary" : "text-muted-foreground")}>Me</span>
            </button>
          </SheetTrigger>
          <SheetContent side="bottom" className="max-h-[85dvh] gap-1 overflow-y-auto rounded-t-2xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
            <SheetTitle className="px-3 pb-2 font-display text-lg">{user?.name || "Me"}</SheetTitle>
            {meItems.map(item => {
              if (item.section === "admin" && user?.role !== "admin") return null;
              return (
                <Link
                  key={item.path}
                  href={item.path}
                  onClick={() => setOpen(false)}
                  aria-current={item.section === section ? "page" : undefined}
                  className={cn(row, item.section === section && "bg-muted font-semibold")}
                >
                  <item.icon strokeWidth={1.5} className="h-5 w-5 text-muted-foreground" />
                  {item.label}
                </Link>
              );
            })}
            <div className="my-1 border-t border-border" />
            {user ? (
              <button
                type="button"
                className={cn(row, "text-destructive")}
                onClick={() => {
                  setOpen(false);
                  logout();
                }}
              >
                <LogOut strokeWidth={1.5} className="h-5 w-5" /> Log out
              </button>
            ) : (
              <Link href={getLoginUrl(location)} className={row}>
                <LogIn strokeWidth={1.5} className="h-5 w-5 text-muted-foreground" /> Log in or sign up
              </Link>
            )}
          </SheetContent>
        </Sheet>
      </div>
    </nav>
  );
}
