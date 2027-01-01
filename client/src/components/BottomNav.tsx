/** Phone navigation: four places, with Hexa in the middle for everything it does for you. */
import HexaSheet from "@/components/home/HexaSheet";
import { Hexa } from "@/components/landing/Characters";
import { menuFor, sectionFor, type MenuEntry } from "@/lib/nav";
import { waitingOnYou } from "@/lib/homeLog";
import { cn } from "@/lib/utils";
import { trpc } from "@/lib/trpc";
import { useAuth } from "@/_core/hooks/useAuth";
import { Briefcase, FileText, House, UserRound, type LucideIcon } from "lucide-react";
import { Link, useLocation } from "wouter";

type Tab = { icon: LucideIcon; label: string; path: string; menu: MenuEntry };
const LEFT: Tab[] = [
  { icon: House, label: "Home", path: "/dashboard", menu: "home" },
  { icon: Briefcase, label: "Jobs", path: "/jobs?show=fits", menu: "jobs" },
];
const RIGHT: Tab[] = [
  { icon: FileText, label: "My CV", path: "/cv", menu: "cv" },
  { icon: UserRound, label: "Me", path: "/me", menu: "me" },
];

const cell = "relative flex h-full min-w-0 flex-col items-center justify-center gap-0.5 text-xs no-underline";

export function BottomNav() {
  const { user } = useAuth();
  const [location] = useLocation();
  const current = menuFor(sectionFor(location));
  // Only what is already loaded: the menu never asks for it on its own.
  const overview = trpc.automation.overview.useQuery(undefined, { enabled: false }).data;
  const toPick = user ? (overview?.review.toPick ?? 0) : 0;
  const apps = trpc.applications.list.useQuery(undefined, { enabled: false }).data;
  const asking = user && overview ? waitingOnYou(overview, apps ?? []) : 0;
  const onHexa = current === "hexa";

  const link = (tab: Tab, badge = 0, meaning = "need you") => {
    const active = tab.menu === current;
    return (
      <Link key={tab.path} href={tab.menu === "jobs" && !user ? "/jobs" : tab.path} aria-current={active ? "page" : undefined} className={cn(cell, active ? "font-bold text-loud dark:text-primary" : "font-medium text-muted-foreground")}>
        <tab.icon strokeWidth={active ? 2.25 : 1.75} className={cn("size-[1.375rem]", active && "hx-pop")} aria-hidden />
        {tab.label}
        {badge > 0 && (
          <span className="absolute left-[calc(50%+0.375rem)] top-1.5 grid h-[1.125rem] min-w-[1.125rem] place-items-center rounded-full bg-coal px-1 text-[11px] font-bold text-white dark:bg-sun dark:text-coal">
            {badge}<span className="sr-only"> {meaning}</span>
          </span>
        )}
      </Link>
    );
  };

  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card pb-[env(safe-area-inset-bottom)]">
      <div className="grid h-16 grid-cols-5">
        {link(LEFT[0], asking)}
        {link(LEFT[1], toPick, "to pick")}
        <HexaSheet>
          <button type="button" className={cn(cell, "justify-end pb-2", onHexa ? "font-bold text-loud dark:text-primary" : "font-medium text-muted-foreground")}>
            <span className="absolute -top-5 grid size-14 place-items-start justify-center overflow-hidden rounded-full bg-loud ring-[5px] ring-card transition-transform active:scale-95">
              <Hexa className="ml-0.5 mt-1.5 h-[4.5rem] w-auto" />
            </span>
            Hexa
          </button>
        </HexaSheet>
        {link(RIGHT[0])}
        {link(RIGHT[1])}
      </div>
    </nav>
  );
}
