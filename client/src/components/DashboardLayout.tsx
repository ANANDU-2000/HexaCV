import Brand from "@/shared/ui/Brand";
import { useAuth } from "@/_core/hooks/useAuth";
import { Avatar, AvatarFallback } from "@/shared/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import { useIsMobile } from "@/shared/hooks/useMobile";
import { ShieldCheck, LogIn, LogOut, Ticket } from "lucide-react";
import { useLayoutEffect } from "react";
import { Link, useLocation } from "wouter";
import { SECTION_LABEL, sectionFor } from "@/lib/nav";
import { DashboardLayoutSkeleton } from './DashboardLayoutSkeleton';
import { BottomNav } from './BottomNav';
import { EmailCheckBanner } from './EmailCheckBanner';
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { showOwnAccount } from "@/lib/adminHome";

/** The frame of every signed-in page. The admin has its own. */
export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { loading } = useAuth();
  return loading ? <DashboardLayoutSkeleton /> : <Frame>{children}</Frame>;
}

function Frame({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const creditsQuery = trpc.credits.getBalance.useQuery(undefined, {
    enabled: !!user,
  });
  const creditBalance = creditsQuery.data?.balance ?? null;
  const creditPillLabel =
    creditBalance == null
      ? null
      : creditBalance > 0
        ? `${creditBalance} credit${creditBalance === 1 ? "" : "s"} left`
        : "Out of credits";
  const [location] = useLocation();
  const currentPath = location.split("?")[0];
  // Pages under a section (one job, a CV tool) keep its name and highlight.
  const section = sectionFor(currentPath);
  const title = section && SECTION_LABEL[section];
  const isMobile = useIsMobile();
  // Home fills the screen and has its own top line.
  const onHome = currentPath === "/dashboard" && !!user;
  // Home is green from edge to edge while Hexa works. Only what Home already loaded is read.
  const agent = trpc.automation.overview.useQuery(undefined, { enabled: false }).data;
  const green = onHome && !!agent && agent.rule.status !== "off";
  // Home counts sends, as on a phone. The other pages count credits.
  const sends = green ? agent.plan.left : null;
  const pill = sends === null ? creditPillLabel : `${sends} ${sends === 1 ? "send" : "sends"} left`;

  // A layout effect, so a page that sets a more exact title does so afterwards and wins.
  useLayoutEffect(() => {
    if (title) document.title = `${title} | HexaCV`;
  }, [location, title]);

  return (
    <div className={cn("flex min-h-svh w-full flex-col bg-background", green && "md:bg-loud")}>
      {!isMobile && (
        <header className={cn("h-14 shrink-0 px-6", green ? "text-white" : "border-b border-border")}>
          <div className="mx-auto flex h-full w-full max-w-[1280px] items-center gap-3">
            <Link href="/dashboard" aria-label="HexaCV home" className="hx-press mr-auto flex min-h-11 items-center rounded-lg no-underline">
              <Brand className={green ? "text-white [&_svg]:text-white" : undefined} />
            </Link>
            {pill && (
              <Link href={sends === null ? "/dashboard/billing" : "/pricing"} className={cn("inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-semibold tabular-nums no-underline", green ? "bg-sun text-coal" : "bg-muted text-foreground hover:bg-primary-soft")}>
                <Ticket className="size-4" aria-hidden /> {pill}
              </Link>
            )}
            {user ? (
              <AccountMenu>
                <button aria-label="Your account" className="grid size-11 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-sun"><Initial name={user.name} light={green} /></button>
              </AccountMenu>
            ) : (
              <Link href="/login" className="inline-flex h-10 items-center gap-2 rounded-full bg-loud px-4 text-sm font-semibold text-white no-underline"><LogIn className="size-4" aria-hidden /> Log in or sign up</Link>
            )}
          </div>
        </header>
      )}
      {isMobile && !onHome && (
        <div className="flex border-b h-14 items-center justify-between bg-background/95 px-2 backdrop-blur supports-[backdrop-filter]:backdrop-blur sticky top-0 z-40">
          {/* The page's own heading names it, so the bar carries the brand. */}
            <Link href="/dashboard" aria-label="HexaCV home" className="flex min-h-11 items-center gap-2 pl-2 no-underline">
              <Brand />
            </Link>
          {creditPillLabel && (
            <Link href="/dashboard/billing" className="mr-1 inline-flex min-h-11 items-center rounded-lg px-2.5 text-[13px] font-semibold tabular-nums text-primary no-underline">
              {creditPillLabel}
            </Link>
          )}
        </div>
      )}
      <main className={onHome ? "flex-1 px-3 pb-[4.75rem] md:px-6 md:pb-24 md:pt-2" : "flex-1 px-4 pt-5 pb-28 lg:px-8 lg:pt-6"}>
        {/* Balanced fluid container up to 1280px so desktop workspaces fill the screen cleanly. */}
        <div className="mx-auto w-full max-w-[1280px]">
          <EmailCheckBanner />
          {children}
        </div>
      </main>
      <BottomNav />
    </div>
  );
}

const Initial = ({ name, light }: { name?: string | null; light?: boolean }) => (
  <Avatar className="h-9 w-9 shrink-0">
    <AvatarFallback className={cn("text-xs font-bold", light ? "bg-white text-loud" : "bg-sidebar-primary text-sidebar-primary-foreground")}>{name?.charAt(0).toUpperCase() || "A"}</AvatarFallback>
  </Avatar>
);

/** `children` is the button that opens it. */
function AccountMenu({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const [, setLocation] = useLocation();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <p className="truncate px-2 py-1.5 text-sm text-muted-foreground">{user?.email}</p>
        {user?.role === "admin" && (
          <DropdownMenuItem className="cursor-pointer" onClick={() => { showOwnAccount(false); setLocation("/admin"); }}>
            <ShieldCheck className="mr-2 h-4 w-4" />
            <span>Back to admin</span>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem onClick={logout} className="cursor-pointer text-destructive focus:text-destructive">
          <LogOut className="mr-2 h-4 w-4" />
          <span>Sign out</span>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
