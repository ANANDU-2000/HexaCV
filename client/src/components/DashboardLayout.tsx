import Brand, { BrandMark } from "@/shared/ui/Brand";
import { useAuth } from "@/_core/hooks/useAuth";
import { Avatar, AvatarFallback } from "@/shared/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/shared/ui/dropdown-menu";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarInset,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarProvider,
  SidebarTrigger,
  useSidebar,
} from "@/shared/ui/sidebar";
import { useIsMobile } from "@/shared/hooks/useMobile";
import {
  ShieldCheck, LogIn, LogOut, PanelLeft, Ticket, UserRound
} from "lucide-react";
import { CSSProperties, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { SECTION_LABEL, sectionFor } from "@/lib/nav";
import { DashboardLayoutSkeleton } from './DashboardLayoutSkeleton';
import { BottomNav } from './BottomNav';
import { ADMIN_GROUPS, ADMIN_TABS } from "./admin/tabs";
import { Button } from "@/shared/ui/button";
import { trpc } from "@/lib/trpc";
import { cn } from "@/lib/utils";
import { showOwnAccount } from "@/lib/adminHome";

const adminMenuItems = ADMIN_TABS.map(tab => ({
  icon: tab.icon,
  label: tab.label,
  path: `/admin?tab=${tab.id}`,
  tab: tab.id as string,
}));

const SIDEBAR_WIDTH_KEY = "sidebar-width";
const DEFAULT_WIDTH = 232;
const MIN_WIDTH = 200;
const MAX_WIDTH = 480;

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [sidebarWidth, setSidebarWidth] = useState(() => {
    const saved = localStorage.getItem(SIDEBAR_WIDTH_KEY);
    return saved ? parseInt(saved, 10) : DEFAULT_WIDTH;
  });
  const { loading } = useAuth();

  useEffect(() => {
    localStorage.setItem(SIDEBAR_WIDTH_KEY, sidebarWidth.toString());
  }, [sidebarWidth]);

  if (loading) {
    return <DashboardLayoutSkeleton />
  }



  return (
    <SidebarProvider
      style={
        {
          "--sidebar-width": `${sidebarWidth}px`,
        } as CSSProperties
      }
    >
      <DashboardLayoutContent setSidebarWidth={setSidebarWidth}>
        {children}
      </DashboardLayoutContent>
    </SidebarProvider>
  );
}

type DashboardLayoutContentProps = {
  children: React.ReactNode;
  setSidebarWidth: (width: number) => void;
};

function DashboardLayoutContent({
  children,
  setSidebarWidth,
}: DashboardLayoutContentProps) {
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
  const [location, setLocation] = useLocation();
  const search = useSearch();
  const { state, toggleSidebar } = useSidebar();
  const isCollapsed = state === "collapsed";
  const [isResizing, setIsResizing] = useState(false);
  const sidebarRef = useRef<HTMLDivElement>(null);
  const currentPath = location.split("?")[0];
  const currentSearch = location.includes("?") ? location.split("?")[1] : search;
  const activeAdminTab = new URLSearchParams(currentSearch).get("tab") || "overview";
  const isAdminRoute = (currentPath.startsWith("/admin") || currentPath.startsWith("/dashboard/admin")) && (!user || user.role === "admin");
  // Pages under a section (one job, a CV tool) keep its name and highlight.
  const section = sectionFor(currentPath);
  const title = isAdminRoute
    ? adminMenuItems.find(item => item.tab === activeAdminTab)?.label
    : section && SECTION_LABEL[section];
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

  useEffect(() => {
    if (isCollapsed) {
      setIsResizing(false);
    }
  }, [isCollapsed]);

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isResizing) return;

      const sidebarLeft = sidebarRef.current?.getBoundingClientRect().left ?? 0;
      const newWidth = e.clientX - sidebarLeft;
      if (newWidth >= MIN_WIDTH && newWidth <= MAX_WIDTH) {
        setSidebarWidth(newWidth);
      }
    };

    const handleMouseUp = () => {
      setIsResizing(false);
    };

    if (isResizing) {
      document.addEventListener("mousemove", handleMouseMove);
      document.addEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "col-resize";
      document.body.style.userSelect = "none";
    }

    return () => {
      document.removeEventListener("mousemove", handleMouseMove);
      document.removeEventListener("mouseup", handleMouseUp);
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };
  }, [isResizing, setSidebarWidth]);

  return (
    <>
      {isAdminRoute && <div className="relative" ref={sidebarRef}>
        <Sidebar
          collapsible="icon"
          className="border-r border-sidebar-border"
          disableTransition={isResizing}
        >
          <SidebarHeader className="h-14 justify-center border-b border-sidebar-border/70 px-3">
            <div className="flex w-full items-center justify-between gap-2 transition-all">
              {!isCollapsed ? (
                <Link href="/admin" aria-label="HexaCV admin" className="hx-press flex min-h-11 min-w-0 items-center gap-2.5 no-underline">
                  <Brand />
                  <span className="rounded-md bg-foreground px-1.5 py-0.5 text-xs font-semibold text-background">Admin</span>
                </Link>
              ) : (
                <button
                  onClick={toggleSidebar}
                  className="hx-press mx-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-lg hover:bg-sidebar-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label="Expand navigation"
                >
                  <BrandMark />
                </button>
              )}
              {!isCollapsed && (
                <button
                  onClick={toggleSidebar}
                  className="hx-press flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label="Collapse navigation"
                >
                  <PanelLeft className="h-4 w-4" />
                </button>
              )}
            </div>
          </SidebarHeader>

          <SidebarContent className="gap-0 pt-2">
              <div className="space-y-2 px-2">
                {ADMIN_GROUPS.map(group => {
                  const groupItems = adminMenuItems.filter(
                    item => ADMIN_TABS.find(t => t.id === item.tab)?.group === group
                  );
                  return (
                    <div key={group}>
                      {!isCollapsed && (
                        <p className="mb-1 px-2.5 text-xs font-medium text-muted-foreground">
                          {group}
                        </p>
                      )}
                      <SidebarMenu className="space-y-0.5">
                        {groupItems.map(item => {
                          const isActive = item.tab === activeAdminTab;
                          return (
                            <SidebarMenuItem key={item.path}>
                              <SidebarMenuButton
                                isActive={isActive}
                                onClick={() => setLocation(item.path)}
                                tooltip={item.label}
                                className={`hx-press h-9 rounded-lg px-2.5 text-sm pointer-coarse:h-11 ${
                                  isActive
                                    ? "bg-primary-soft font-semibold text-primary-dark hover:bg-primary-soft hover:text-primary-dark"
                                    : "font-medium text-sidebar-foreground/80 hover:bg-sidebar-accent hover:text-foreground"
                                }`}
                              >
                                <item.icon
                                  className={`h-4 w-4 ${isActive ? "text-primary" : "text-sidebar-foreground/55"}`}
                                  strokeWidth={isActive ? 2 : 1.75}
                                />
                                <span>{item.label}</span>
                              </SidebarMenuButton>
                            </SidebarMenuItem>
                          );
                        })}
                      </SidebarMenu>
                    </div>
                  );
                })}
              </div>
          </SidebarContent>

          <SidebarFooter className="space-y-1.5 border-t border-sidebar-border/70 p-2.5">
            <AccountMenu admin>
              <button className="flex items-center gap-3 rounded-lg px-1 py-1 hover:bg-sidebar-accent transition-colors w-full text-left group-data-[collapsible=icon]:justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                <Initial name={user?.name} />
                <div className="flex-1 min-w-0 group-data-[collapsible=icon]:hidden">
                  <p className="text-sm font-medium truncate leading-none">{user?.name || user?.email?.split("@")[0] || "Your account"}</p>
                  <p className="text-xs text-sidebar-foreground/70 truncate mt-1.5">{user?.email || "No email"}</p>
                </div>
              </button>
            </AccountMenu>
          </SidebarFooter>
        </Sidebar>
        <div
          className={`absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-primary/20 transition-colors ${isCollapsed ? "hidden" : ""}`}
          onMouseDown={() => {
            if (isCollapsed) return;
            setIsResizing(true);
          }}
          style={{ zIndex: 50 }}
        />
      </div>}

      <SidebarInset className={green ? "md:bg-loud" : undefined}>
        {!isMobile && !isAdminRoute && (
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
            {isAdminRoute ? (
              <div className="flex items-center gap-2 pl-2">
                <SidebarTrigger className="h-11 w-11 rounded-lg bg-background" />
                <span className="font-display tracking-tight text-foreground">{title ?? "Admin"}</span>
              </div>
            ) : (
              <Link href="/dashboard" aria-label="HexaCV home" className="flex min-h-11 items-center gap-2 pl-2 no-underline">
                <Brand />
              </Link>
            )}
            {creditPillLabel && (
              <Link href="/dashboard/billing" className="mr-1 inline-flex min-h-11 items-center rounded-lg px-2.5 text-[13px] font-semibold tabular-nums text-primary no-underline">
                {creditPillLabel}
              </Link>
            )}
          </div>
        )}
        <main className={onHome ? "flex-1 px-3 pb-[4.75rem] md:px-6 md:pb-24 md:pt-2" : `flex-1 px-4 pt-5 lg:px-8 lg:pt-6 ${isAdminRoute ? "pb-6" : "pb-28"}`}>
          {/* Balanced fluid container up to 1280px so desktop workspaces fill the screen cleanly. */}
          <div className="mx-auto w-full max-w-[1280px]">{children}</div>
        </main>
      </SidebarInset>

      {!isAdminRoute && <BottomNav />}
    </>
  );
}

const Initial = ({ name, light }: { name?: string | null; light?: boolean }) => (
  <Avatar className="h-9 w-9 shrink-0">
    <AvatarFallback className={cn("text-xs font-bold", light ? "bg-white text-loud" : "bg-sidebar-primary text-sidebar-primary-foreground")}>{name?.charAt(0).toUpperCase() || "A"}</AvatarFallback>
  </Avatar>
);

/** `children` is the button that opens it. */
function AccountMenu({ admin = false, children }: { admin?: boolean; children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const [, setLocation] = useLocation();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        {!admin && <p className="truncate px-2 py-1.5 text-sm text-muted-foreground">{user?.email}</p>}
        {user?.role === "admin" && (
          <DropdownMenuItem className="cursor-pointer" onClick={() => { showOwnAccount(admin); setLocation(admin ? "/dashboard" : "/admin"); }}>
            {admin ? <UserRound className="mr-2 h-4 w-4" /> : <ShieldCheck className="mr-2 h-4 w-4" />}
            <span>{admin ? "Open my own account" : "Back to admin"}</span>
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
