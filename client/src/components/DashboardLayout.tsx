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
  SidebarGroupLabel,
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
  Briefcase, Send, FileText, ShieldCheck, LogIn, LogOut, PanelLeft, Settings, House, Layers, Zap
} from "lucide-react";
import { CSSProperties, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { SECTION_LABEL, menuFor, sectionFor } from "@/lib/nav";
import { DashboardLayoutSkeleton } from './DashboardLayoutSkeleton';
import { BottomNav } from './BottomNav';
import { ADMIN_GROUPS, ADMIN_TABS } from "./admin/tabs";
import { Button } from "@/shared/ui/button";
import { trpc } from "@/lib/trpc";
import { CAREER_TOOLS } from "@/lib/careerTools";

const menuItems = [
  { icon: House, label: "Home", path: "/dashboard", menu: "home" },
  { icon: Briefcase, label: "Find Jobs", path: "/jobs", menu: "jobs" },
  { icon: Send, label: "Applications", path: "/applications", menu: "applications" },
  { icon: FileText, label: "My CV", path: "/cv", menu: "cv" },
  { icon: Zap, label: "Auto Apply", path: "/auto-apply", menu: "autoApply" },
  { icon: ShieldCheck, label: "Admin", path: "/admin", menu: "admin", adminOnly: true },
];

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
  const { user, logout } = useAuth();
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
  const isAdminRoute = currentPath.startsWith("/admin") || currentPath.startsWith("/dashboard/admin");
  const visibleMenuItems = isAdminRoute ? adminMenuItems : menuItems;
  // Pages under a section (one job, a CV tool) keep its name and highlight.
  const section = sectionFor(currentPath);
  const title = isAdminRoute
    ? adminMenuItems.find(item => item.tab === activeAdminTab)?.label
    : section && SECTION_LABEL[section];
  const isMobile = useIsMobile();
  // A tool listed on its own is highlighted alone, not along with the section it sits under.
  const onTool = CAREER_TOOLS.some(tool => tool.section === section);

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
      <div className="relative" ref={sidebarRef}>
        <Sidebar
          collapsible="icon"
          className="border-r border-sidebar-border"
          disableTransition={isResizing}
        >
          <SidebarHeader className="h-14 justify-center border-b border-sidebar-border/70 px-3">
            <div className="flex w-full items-center justify-between gap-2 transition-all">
              {!isCollapsed ? (
                <Link href={isAdminRoute ? "/admin" : "/dashboard"} className="apple-press flex min-w-0 items-center gap-2.5 py-1 no-underline">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-foreground text-background" aria-hidden>
                    <Layers className="h-3.5 w-3.5" strokeWidth={2} />
                  </span>
                  <span className="truncate font-display text-[15px] font-semibold tracking-[-0.02em] text-sidebar-foreground">
                    {isAdminRoute ? "Admin" : "HexaCV"}
                  </span>
                </Link>
              ) : (
                <button
                  onClick={toggleSidebar}
                  className="apple-press mx-auto flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-foreground text-background hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label="Expand navigation"
                >
                  <Layers className="h-4 w-4" strokeWidth={2} />
                </button>
              )}
              {!isCollapsed && (
                <button
                  onClick={toggleSidebar}
                  className="apple-press flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-sidebar-foreground/60 hover:bg-sidebar-accent hover:text-sidebar-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  aria-label="Collapse navigation"
                >
                  <PanelLeft className="h-4 w-4" />
                </button>
              )}
            </div>
          </SidebarHeader>

          <SidebarContent className="gap-0 pt-2">
            {isAdminRoute ? (
              <div className="space-y-4 px-2 py-1">
                {ADMIN_GROUPS.map(group => {
                  const groupItems = adminMenuItems.filter(
                    item => ADMIN_TABS.find(t => t.id === item.tab)?.group === group
                  );
                  return (
                    <div key={group}>
                      {!isCollapsed && (
                        <p className="mb-1 px-2.5 text-[10.5px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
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
                                className={`apple-press h-9 rounded-xl px-2.5 text-[13.5px] ${
                                  isActive
                                    ? "bg-card font-semibold text-foreground shadow-[0_1px_3px_rgb(0_0_0/0.06)] hover:bg-card"
                                    : "font-medium text-sidebar-foreground/75 hover:bg-sidebar-accent/70 hover:text-foreground"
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
            ) : (
            <SidebarMenu className="space-y-0.5 px-2">
              {visibleMenuItems.map(item => {
                // Hide admin CRM if they are not an administrator
                if ((item as any).adminOnly && user?.role !== 'admin') return null;
                const isActive = "menu" in item && item.menu === menuFor(section) && !onTool;
                return (
                  <SidebarMenuItem key={item.path}>
                    <SidebarMenuButton
                      isActive={isActive}
                      onClick={() => setLocation(item.path)}
                      tooltip={item.label}
                      className={`apple-press h-9 rounded-xl px-2.5 text-[13.5px] ${isActive ? "bg-card font-semibold text-foreground shadow-[0_1px_3px_rgb(0_0_0/0.06)] hover:bg-card" : "font-medium text-sidebar-foreground/80"}`}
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
            )}
            {!isAdminRoute && (
              <>
                <SidebarGroupLabel className="mt-5 px-4 text-[11px] font-medium text-muted-foreground">Career growth</SidebarGroupLabel>
                <SidebarMenu className="space-y-0.5 px-2">
                  {CAREER_TOOLS.map(tool => {
                    const active = tool.section === section;
                    return (
                      <SidebarMenuItem key={tool.href}>
                        <SidebarMenuButton
                          isActive={active}
                          onClick={() => setLocation(tool.href)}
                          tooltip={tool.label}
                          className={`h-9 rounded-lg px-2.5 text-[13.5px] transition-colors ${active ? "bg-[color:var(--primary-soft)] font-medium text-[color:var(--primary-dark)] hover:bg-[color:var(--primary-soft)] hover:text-[color:var(--primary-dark)]" : "font-normal text-sidebar-foreground/85"}`}
                        >
                          <tool.icon className={`h-4 w-4 ${active ? "text-primary" : "text-sidebar-foreground/60"}`} strokeWidth={active ? 2 : 1.75} />
                          <span>{tool.label}</span>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </>
            )}
          </SidebarContent>

          <SidebarFooter className="space-y-1.5 border-t border-sidebar-border/70 p-2.5">
            {creditPillLabel && !isAdminRoute && (
              <Link
                href="/dashboard/billing"
                className="group-data-[collapsible=icon]:hidden flex items-center justify-between rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-medium text-foreground no-underline transition-colors hover:bg-muted"
              >
                <span className="tabular-nums">{creditPillLabel}</span>
                <span className="text-[11px] text-primary">Plan</span>
              </Link>
            )}
            {user || isAdminRoute ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-3 rounded-lg px-1 py-1 hover:bg-sidebar-accent transition-colors w-full text-left group-data-[collapsible=icon]:justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <Avatar className="h-9 w-9 shrink-0">
                      <AvatarFallback className="bg-sidebar-primary text-xs font-bold text-sidebar-primary-foreground">
                        {user?.name?.charAt(0).toUpperCase() || "A"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0 group-data-[collapsible=icon]:hidden">
                      <p className="text-sm font-medium truncate leading-none">
                        {user?.name || user?.email?.split("@")[0] || "Your account"}
                      </p>
                      <p className="text-xs text-sidebar-foreground/70 truncate mt-1.5">
                        {user?.email || "No email"}
                      </p>
                    </div>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48">
                  {!isAdminRoute && (
                    <DropdownMenuItem
                      onClick={() => setLocation("/dashboard/settings")}
                      className="cursor-pointer"
                    >
                      <Settings className="mr-2 h-4 w-4" />
                      <span>Account Settings</span>
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    onClick={logout}
                    className="cursor-pointer text-destructive focus:text-destructive"
                  >
                    <LogOut className="mr-2 h-4 w-4" />
                    <span>Sign out</span>
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            ) : (
              <button
                onClick={() => setLocation("/login")}
                className="flex w-full items-center gap-3 rounded-lg border border-sidebar-foreground/20 px-2 py-2 text-left transition-colors hover:bg-sidebar-accent focus:outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring group-data-[collapsible=icon]:justify-center"
              >
                <LogIn className="h-4 w-4 shrink-0" aria-hidden />
                <span className="text-sm font-medium group-data-[collapsible=icon]:hidden">Log in or sign up</span>
              </button>
            )}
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
      </div>

      <SidebarInset>
        {isMobile && (
          <div className="flex border-b h-14 items-center justify-between bg-background/95 px-2 backdrop-blur supports-[backdrop-filter]:backdrop-blur sticky top-0 z-40">
            {/* The page's own heading names it, so the bar carries the brand. */}
            {isAdminRoute ? (
              <div className="flex items-center gap-2 pl-2">
                <SidebarTrigger className="h-9 w-9 rounded-lg bg-background" />
                <span className="font-display tracking-tight text-foreground">{title ?? "Admin"}</span>
              </div>
            ) : (
              <Link href="/dashboard" className="flex min-h-11 items-center gap-2 pl-2 no-underline">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary" aria-hidden>
                  <Layers className="h-4 w-4 text-primary-foreground" strokeWidth={1.75} />
                </span>
                <span className="font-display text-base text-foreground">HexaCV</span>
              </Link>
            )}
            {creditPillLabel && (
              <Link href="/dashboard/billing" className="mr-2 rounded-md border border-border bg-muted px-2.5 py-1 text-[11px] font-medium tabular-nums text-foreground no-underline">
                {creditPillLabel}
              </Link>
            )}
          </div>
        )}
        <main className={`flex-1 px-4 py-5 lg:px-8 lg:py-6 ${isMobile ? "pb-24" : ""}`}>
          {/* Balanced fluid container up to 1280px so desktop workspaces fill the screen cleanly. */}
          <div className="mx-auto w-full max-w-[1280px]">{children}</div>
        </main>
      </SidebarInset>

      {isMobile && !isAdminRoute && <BottomNav />}
    </>
  );
}
