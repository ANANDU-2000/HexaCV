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
  Briefcase, Send, FileText, ShieldCheck, LogIn, LogOut, PanelLeft, Settings, House, Layers
} from "lucide-react";
import { CSSProperties, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { SECTION_LABEL, menuFor, sectionFor } from "@/lib/nav";
import { DashboardLayoutSkeleton } from './DashboardLayoutSkeleton';
import { BottomNav } from './BottomNav';
import { ADMIN_TABS } from "./admin/tabs";
import { Button } from "@/shared/ui/button";
import { trpc } from "@/lib/trpc";
import { CAREER_TOOLS } from "@/lib/careerTools";

const menuItems = [
  { icon: House, label: "Home", path: "/dashboard", menu: "home" },
  { icon: Briefcase, label: "Find Jobs", path: "/jobs", menu: "jobs" },
  { icon: Send, label: "Applications", path: "/applications", menu: "applications" },
  { icon: FileText, label: "My CV", path: "/cv", menu: "cv" },
  { icon: Settings, label: "Settings", path: "/dashboard/settings", menu: "settings" },
  { icon: ShieldCheck, label: "Admin", path: "/admin", menu: "admin", adminOnly: true },
];

const adminMenuItems = ADMIN_TABS.map(tab => ({
  icon: tab.icon,
  label: tab.label,
  path: `/admin?tab=${tab.id}`,
  tab: tab.id as string,
}));

const SIDEBAR_WIDTH_KEY = "sidebar-width";
const DEFAULT_WIDTH = 240;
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
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground">
        Skip to content
      </a>
      <div className="relative" ref={sidebarRef}>
        <Sidebar
          collapsible="icon"
          className="border-r border-sidebar-border"
          disableTransition={isResizing}
        >
          <SidebarHeader className="h-16 justify-center">
            <div className="flex w-full items-center gap-1 px-1.5 group-data-[collapsible=icon]:px-0">
              <button
                onClick={toggleSidebar}
                className="h-11 w-11 -ml-1.5 flex items-center justify-center hover:bg-sidebar-accent rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0"
                aria-label="Toggle navigation"
              >
                <PanelLeft className="h-4 w-4 text-sidebar-foreground/70" />
              </button>
              {!isCollapsed ? (
                <Link href={isAdminRoute ? "/admin" : "/dashboard"} className="flex min-h-11 items-center truncate font-display text-lg font-semibold text-sidebar-foreground no-underline">
                  {isAdminRoute ? "Admin" : "HexaCV"}
                </Link>
              ) : null}
            </div>
          </SidebarHeader>

          <SidebarContent className="gap-0">
            <SidebarMenu className="px-2 py-1">
              {visibleMenuItems.map(item => {
                // Hide admin CRM if they are not an administrator
                if (!isAdminRoute && (item as any).adminOnly && user?.role !== 'admin') return null;
                const isActive = isAdminRoute
                  ? "tab" in item && item.tab === activeAdminTab
                  : "menu" in item && item.menu === menuFor(section) && !onTool;
                return (
                  <SidebarMenuItem key={item.path}>
                    <SidebarMenuButton
                      isActive={isActive}
                      onClick={() => setLocation(item.path)}
                      tooltip={item.label}
                      className={`h-10 font-normal`}
                    >
                      <item.icon
                        className={`h-4 w-4 ${isActive ? "text-sidebar-primary" : "text-muted-foreground"}`}
                      />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
            {!isAdminRoute && (
              <>
                <SidebarGroupLabel className="mt-4 px-4 text-muted-foreground">Career tools</SidebarGroupLabel>
                <SidebarMenu className="px-2 py-1">
                  {CAREER_TOOLS.map(tool => (
                    <SidebarMenuItem key={tool.href}>
                      <SidebarMenuButton
                        isActive={tool.section === section}
                        onClick={() => setLocation(tool.href)}
                        tooltip={tool.label}
                        className="h-10 font-normal"
                      >
                        <tool.icon className={`h-4 w-4 ${tool.section === section ? "text-sidebar-primary" : "text-muted-foreground"}`} />
                        <span>{tool.label}</span>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  ))}
                </SidebarMenu>
              </>
            )}
          </SidebarContent>

          <SidebarFooter className="p-3 space-y-2">
            {creditPillLabel && !isAdminRoute && (
              <div className="group-data-[collapsible=icon]:hidden px-1">
                <Link href="/dashboard/billing" className="flex min-h-10 items-center justify-between rounded-lg px-2 text-sm text-muted-foreground no-underline hover:bg-sidebar-accent hover:text-foreground">
                  <span className="tabular-nums">{creditPillLabel}</span>
                  <span className="font-medium text-primary">Plan</span>
                </Link>
              </div>
            )}
            {user || isAdminRoute ? (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <button className="flex items-center gap-3 rounded-lg px-2 py-1.5 hover:bg-sidebar-accent transition-colors w-full text-left group-data-[collapsible=icon]:justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <Avatar className="h-9 w-9 shrink-0">
                      <AvatarFallback className="bg-foreground text-xs font-semibold text-background">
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
                      <span>Settings</span>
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
                <SidebarTrigger className="h-11 w-11 rounded-lg bg-background" />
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
              <span className="mr-2 rounded-full bg-muted px-2.5 py-1 text-xs font-medium tabular-nums text-foreground">
                {creditPillLabel}
              </span>
            )}
          </div>
        )}
        <main id="main" tabIndex={-1} className={`flex-1 px-4 pt-5 outline-none lg:px-8 lg:pt-8 ${isMobile && !isAdminRoute ? "pb-24" : "pb-16"}`}>
          {/* One column for every page, so headings start at the same place. */}
          <div className="mx-auto w-full max-w-[1120px]">{children}</div>
        </main>
      </SidebarInset>

      {isMobile && !isAdminRoute && <BottomNav />}
    </>
  );
}
