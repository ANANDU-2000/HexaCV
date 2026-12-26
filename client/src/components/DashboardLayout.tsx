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
  Briefcase, Bookmark, Send, UserRound, FileText, Users, CreditCard, ShieldCheck, LogIn, LogOut, PanelLeft, Settings,
  BarChart3, Globe, House, KeyRound, Receipt, LifeBuoy, Activity
} from "lucide-react";
import { CSSProperties, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { SECTION_LABEL, sectionFor } from "@/lib/nav";
import { DashboardLayoutSkeleton } from './DashboardLayoutSkeleton';
import { BottomNav } from './BottomNav';
import { Button } from "@/shared/ui/button";
import { trpc } from "@/lib/trpc";

const menuItems = [
  { icon: House, label: "Today", path: "/dashboard", section: "today" },
  { icon: Briefcase, label: "Jobs", path: "/jobs", section: "jobs" },
  { icon: Bookmark, label: "Saved jobs", path: "/saved", section: "saved" },
  { icon: Send, label: "Applications", path: "/applications", section: "applications" },
  { icon: FileText, label: "CV Studio", path: "/cv", section: "cv" },
  { icon: UserRound, label: "Career profile", path: "/profile", section: "profile" },
  { icon: CreditCard, label: "Plan & billing", path: "/dashboard/billing", section: "billing" },
  { icon: ShieldCheck, label: "Admin", path: "/admin", section: "admin", adminOnly: true },
];

const adminMenuItems = [
  { icon: BarChart3, label: "CRM Dashboard", path: "/admin?tab=crm", tab: "crm" },
  { icon: Users, label: "Logged-in Users", path: "/admin?tab=users", tab: "users" },
  { icon: Globe, label: "Guest Users", path: "/admin?tab=guests", tab: "guests" },
  { icon: KeyRound, label: "API Key Usage", path: "/admin?tab=api", tab: "api" },
  { icon: Activity, label: "Model routing & usage", path: "/admin?tab=routing", tab: "routing" },
  { icon: Receipt, label: "Payments Received", path: "/admin?tab=payments", tab: "payments" },
  { icon: ShieldCheck, label: "Audit Logs", path: "/admin?tab=audit", tab: "audit" },
  { icon: LifeBuoy, label: "Support Tickets", path: "/admin?tab=tickets", tab: "tickets" },
  { icon: Briefcase, label: "Job sources", path: "/admin?tab=jobs", tab: "jobs" },
];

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
  const activeAdminTab = new URLSearchParams(currentSearch).get("tab") || "crm";
  const isAdminRoute = currentPath.startsWith("/admin") || currentPath.startsWith("/dashboard/admin") || currentPath === "/url";
  const visibleMenuItems = isAdminRoute ? adminMenuItems : menuItems;
  // Pages under a section (one job, a CV tool) keep its name and highlight.
  const section = sectionFor(currentPath);
  const title = isAdminRoute
    ? adminMenuItems.find(item => item.tab === activeAdminTab)?.label
    : section && SECTION_LABEL[section];
  const isMobile = useIsMobile();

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
          className="border-r-0"
          disableTransition={isResizing}
        >
          <SidebarHeader className="h-16 justify-center">
            <div className="flex items-center gap-3 px-2 transition-all w-full">
              <button
                onClick={toggleSidebar}
                className="h-8 w-8 flex items-center justify-center hover:bg-sidebar-accent rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0"
                aria-label="Toggle navigation"
              >
                <PanelLeft className="h-4 w-4 text-sidebar-foreground/70" />
              </button>
              {!isCollapsed ? (
                <Link href={isAdminRoute ? "/admin" : "/dashboard"} className="truncate font-display text-lg text-sidebar-foreground no-underline">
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
                  : "section" in item && item.section === section;
                return (
                  <SidebarMenuItem key={item.path}>
                    <SidebarMenuButton
                      isActive={isActive}
                      onClick={() => setLocation(item.path)}
                      tooltip={item.label}
                      className={`h-10 transition-all font-normal`}
                    >
                      <item.icon
                        className={`h-4 w-4 ${isActive ? "text-sidebar-primary" : ""}`}
                      />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarContent>

          <SidebarFooter className="p-3 space-y-2">
            {creditPillLabel && !isAdminRoute && (
              <div className="group-data-[collapsible=icon]:hidden rounded-full border border-border bg-muted px-3 py-2 text-center text-xs font-semibold text-foreground">
                {creditPillLabel}
              </div>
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
                        {user?.name || "Admin User"}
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
            <div className="flex items-center gap-2 pl-2">
              {isAdminRoute && <SidebarTrigger className="h-9 w-9 rounded-lg bg-background" />}
              <span className="font-display tracking-tight text-foreground">{title ?? "HexaCV"}</span>
            </div>
            {creditPillLabel && (
              <span className="mr-2 rounded-full border border-border bg-muted px-2.5 py-1 text-[11px] font-semibold text-foreground">
                {creditPillLabel}
              </span>
            )}
          </div>
        )}
        <main className={`flex-1 p-4 ${isMobile ? "pb-20" : ""}`}>{children}</main>
      </SidebarInset>

      {isMobile && !isAdminRoute && <BottomNav />}
    </>
  );
}
