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
  Briefcase, Bookmark, Send, UserRound, FileText, Zap, Users, CreditCard, ShieldCheck, LogOut, PanelLeft, Settings,
  BarChart3, Globe, KeyRound, Receipt, LifeBuoy, Activity, Brain, ClipboardList, GitCompare, Mail
} from "lucide-react";
import { CSSProperties, useEffect, useRef, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { DashboardLayoutSkeleton } from './DashboardLayoutSkeleton';
import { BottomNav } from './BottomNav';
import { Button } from "@/shared/ui/button";
import { trpc } from "@/lib/trpc";

const menuItems = [
  { icon: Briefcase, label: "Jobs", path: "/jobs" },
  { icon: Send, label: "Applications", path: "/applications" },
  { icon: Bookmark, label: "Saved jobs", path: "/saved" },
  { icon: UserRound, label: "Career profile", path: "/profile" },
  { icon: FileText, label: "Resume Builder", path: "/builder/target" },
  { icon: Zap, label: "ATS Scanner", path: "/dashboard/ats" },
  { icon: Brain, label: "AI Analyzer", path: "/dashboard/analyzer" },
  { icon: ClipboardList, label: "JD Analyzer", path: "/dashboard/jd-analyzer" },
  { icon: GitCompare, label: "Resume Matcher", path: "/dashboard/matcher" },
  { icon: Mail, label: "Cover Letter AI", path: "/dashboard/cover-letter" },
  { icon: CreditCard, label: "Buy credits", path: "/dashboard/billing" },
  { icon: ShieldCheck, label: "Admin Page", path: "/admin", adminOnly: true }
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
const DEFAULT_WIDTH = 280;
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
        ? `${creditBalance} build${creditBalance === 1 ? "" : "s"} left`
        : "0 credits — ₹99 per build";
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
  const activeMenuItem = visibleMenuItems.find(item => {
    if (isAdminRoute) return "tab" in item && item.tab === activeAdminTab;
    // Pages under a menu item (one job, one application) keep its name.
    const path = currentPath.startsWith("/apply/") ? "/applications" : currentPath;
    return path === item.path || path.startsWith(`${item.path}/`);
  });
  const isMobile = useIsMobile();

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
                className="h-8 w-8 flex items-center justify-center hover:bg-accent rounded-lg transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-ring shrink-0"
                aria-label="Toggle navigation"
              >
                <PanelLeft className="h-4 w-4 text-muted-foreground" />
              </button>
              {!isCollapsed ? (
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-semibold tracking-tight truncate">
                    {isAdminRoute ? "Admin Console" : "Navigation"}
                  </span>
                </div>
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
                  : currentPath === item.path;
                return (
                  <SidebarMenuItem key={item.path}>
                    <SidebarMenuButton
                      isActive={isActive}
                      onClick={() => setLocation(item.path)}
                      tooltip={item.label}
                      className={`h-10 transition-all font-normal`}
                    >
                      <item.icon
                        className={`h-4 w-4 ${isActive ? "text-primary" : ""}`}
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
                  <button className="flex items-center gap-3 rounded-lg px-1 py-1 hover:bg-accent/50 transition-colors w-full text-left group-data-[collapsible=icon]:justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                    <Avatar className="h-9 w-9 border shrink-0 bg-blue-600 text-white">
                      <AvatarFallback className="text-xs font-bold">
                        {user?.name?.charAt(0).toUpperCase() || "A"}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0 group-data-[collapsible=icon]:hidden">
                      <p className="text-sm font-medium truncate leading-none">
                        {user?.name || "Admin User"}
                      </p>
                      <p className="text-xs text-muted-foreground truncate mt-1.5">
                        {user?.email || "No email"}
                      </p>
                    </div>
                  </button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-48 bg-white">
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
                className="flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-accent/50 bg-slate-100 border border-slate-200 transition-colors w-full text-left group-data-[collapsible=icon]:justify-center focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <Avatar className="h-9 w-9 border shrink-0 bg-blue-100 text-blue-600">
                  <AvatarFallback className="text-xs font-bold">G</AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0 group-data-[collapsible=icon]:hidden">
                  <p className="text-xs font-bold text-slate-800 leading-none">
                    Guest User
                  </p>
                  <p className="text-[10px] text-blue-600 font-medium truncate mt-1">
                    Sign In to sync ➔
                  </p>
                </div>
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
            <div className="flex items-center gap-2">
              <SidebarTrigger className="h-9 w-9 rounded-lg bg-background" />
              <div className="flex items-center gap-3">
                <div className="flex flex-col gap-1">
                  <span className="tracking-tight text-foreground font-display">
                    {activeMenuItem?.label ?? "Menu"}
                  </span>
                </div>
              </div>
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
