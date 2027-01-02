/** The frame around every admin page: navigation, quick jump, alerts, theme and account. */
import { Bell, ChevronRight, LogOut, Moon, PanelLeft, Search, Sun, UserRound } from "lucide-react";
import { useEffect, useLayoutEffect, useState, type CSSProperties } from "react";
import { Link, useLocation, useSearch } from "wouter";
import { useAuth } from "@/_core/hooks/useAuth";
import { showOwnAccount } from "@/lib/adminHome";
import { useAdminTheme } from "@/lib/adminTheme";
import { trpc } from "@/lib/trpc";
import { Avatar, AvatarFallback } from "@/shared/ui/avatar";
import Brand, { BrandMark } from "@/shared/ui/Brand";
import { Button } from "@/shared/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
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
  useSidebar,
} from "@/shared/ui/sidebar";
import AdminArea from "../AdminArea";
import { ADMIN_GROUPS, ADMIN_TABS, tabLink, type AdminTab } from "../tabs";
import { useHealth } from "../ui/useHealth";
import { QuickJump } from "./QuickJump";

const OPEN_KEY = "hexa-admin-sidebar";

function useAdminTab() {
  const asked = new URLSearchParams(useSearch()).get("tab");
  return ADMIN_TABS.find(tab => tab.id === asked) ?? ADMIN_TABS[0]!;
}

export default function AdminShell() {
  const [open, setOpen] = useState(() => {
    try {
      return localStorage.getItem(OPEN_KEY) !== "closed";
    } catch {
      return true;
    }
  });
  const remember = (next: boolean) => {
    setOpen(next);
    try {
      localStorage.setItem(OPEN_KEY, next ? "open" : "closed");
    } catch {
      // It still opens and closes for this visit.
    }
  };
  return (
    <SidebarProvider open={open} onOpenChange={remember} style={{ "--sidebar-width": "236px" } as CSSProperties}>
      <Navigation />
      <Page />
    </SidebarProvider>
  );
}

function Navigation() {
  const current = useAdminTab();
  const { state, isMobile, setOpenMobile, toggleSidebar } = useSidebar();
  const [, go] = useLocation();
  const { user, logout } = useAuth();
  const small = state === "collapsed" && !isMobile;
  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader className="h-14 justify-center border-b border-sidebar-border px-3">
        {small ? (
          <button type="button" onClick={toggleSidebar} aria-label="Expand navigation" className="mx-auto grid size-8 place-items-center rounded-lg outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring">
            <BrandMark />
          </button>
        ) : (
          <div className="flex items-center justify-between gap-2">
            <Link href="/admin" aria-label="HexaCV admin" onClick={() => setOpenMobile(false)} className="flex min-h-11 min-w-0 items-center gap-2 no-underline">
              <Brand />
              <span className="rounded-md border border-sidebar-border px-1.5 py-0.5 text-xs font-medium text-muted-foreground">Admin</span>
            </Link>
            <button type="button" onClick={toggleSidebar} aria-label="Collapse navigation" className="grid size-9 shrink-0 place-items-center rounded-lg text-muted-foreground outline-none hover:bg-sidebar-accent hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring pointer-coarse:size-11">
              <PanelLeft className="size-4" aria-hidden />
            </button>
          </div>
        )}
      </SidebarHeader>
      <SidebarContent className="gap-0 overflow-x-hidden px-2 py-3">
        <nav aria-label="Admin" className="space-y-4">
          {ADMIN_GROUPS.map(group => (
            <div key={group}>
              {!small && group !== "Overview" && <p className="mb-1 px-2.5 text-xs font-medium text-muted-foreground">{group}</p>}
              <SidebarMenu className="gap-0.5">
                {ADMIN_TABS.filter(tab => tab.group === group).map(tab => {
                  const active = tab.id === current.id;
                  return (
                    <SidebarMenuItem key={tab.id}>
                      <SidebarMenuButton asChild isActive={active} tooltip={tab.label} className={`h-9 rounded-lg px-2.5 text-sm no-underline pointer-coarse:h-11 ${active ? "bg-primary-soft font-semibold text-primary-dark hover:bg-primary-soft hover:text-primary-dark" : "font-medium text-foreground/80 hover:bg-sidebar-accent hover:text-foreground"}`}>
                        <Link href={tabLink(tab.id)} aria-current={active ? "page" : undefined} onClick={() => setOpenMobile(false)}>
                          <tab.icon className={`size-4 ${active ? "text-primary" : "text-muted-foreground"}`} aria-hidden />
                          <span>{tab.label}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </div>
          ))}
        </nav>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border p-2">
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button type="button" aria-label="Your account" className="flex w-full items-center gap-2.5 rounded-lg p-1.5 text-left outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-ring group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0">
              <Avatar className="size-8 shrink-0">
                <AvatarFallback className="bg-primary-soft text-xs font-semibold text-primary-dark">{(user?.name || user?.email || "A").charAt(0).toUpperCase()}</AvatarFallback>
              </Avatar>
              <span className="min-w-0 group-data-[collapsible=icon]:hidden">
                <span className="block truncate text-sm font-medium leading-5">{user?.name || "Admin"}</span>
                <span className="block truncate text-xs text-muted-foreground">{user?.email}</span>
              </span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="start" className="w-56">
            <DropdownMenuItem onClick={() => { showOwnAccount(true); go("/dashboard"); }}>
              <UserRound aria-hidden /> Open my own account
            </DropdownMenuItem>
            <DropdownMenuItem onClick={logout} className="text-destructive focus:text-destructive">
              <LogOut aria-hidden /> Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarFooter>
    </Sidebar>
  );
}

function Page() {
  const tab = useAdminTab();
  const { toggleSidebar } = useSidebar();
  const { dark, toggle } = useAdminTheme();
  const [jumping, setJumping] = useState(false);

  useLayoutEffect(() => {
    document.title = `${tab.label} | HexaCV Admin`;
  }, [tab.label]);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [tab.id]);
  useEffect(() => {
    const keys = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setJumping(open => !open);
      }
    };
    window.addEventListener("keydown", keys);
    return () => window.removeEventListener("keydown", keys);
  }, []);

  return (
    <SidebarInset className="min-w-0">
      <header className="sticky top-0 z-30 flex h-14 items-center gap-1.5 border-b border-border-subtle bg-background px-2 sm:px-4 lg:px-6">
        <Button variant="ghost" size="icon" className="md:hidden" onClick={toggleSidebar} aria-label="Open navigation">
          <PanelLeft aria-hidden />
        </Button>
        <nav aria-label="Breadcrumb" className="min-w-0 flex-1">
          <ol className="flex min-w-0 items-center gap-1 text-[13px] text-muted-foreground">
            <li className="hidden sm:block"><Link href="/admin" className="rounded-md text-muted-foreground no-underline hover:text-foreground">Admin</Link></li>
            {tab.group !== "Overview" && (
              <li className="hidden items-center gap-1 sm:flex"><ChevronRight className="size-3.5" aria-hidden />{tab.group}</li>
            )}
            <li className="flex min-w-0 items-center gap-1 font-medium text-foreground" aria-current="page">
              <ChevronRight className="hidden size-3.5 text-muted-foreground sm:block" aria-hidden />
              <span className="truncate">{tab.label}</span>
            </li>
          </ol>
        </nav>
        <button
          type="button"
          onClick={() => setJumping(true)}
          aria-label="Find a page or a person"
          className="inline-flex h-9 items-center gap-2 rounded-[10px] px-2.5 text-[13px] text-muted-foreground outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring md:w-60 md:border md:border-input md:bg-card pointer-coarse:h-11 pointer-coarse:min-w-11"
        >
          <Search className="size-4" aria-hidden />
          <span className="hidden flex-1 text-left md:block">Find a page or person</span>
          <kbd className="hidden rounded border border-border-subtle bg-muted px-1.5 font-sans text-xs md:block">Ctrl K</kbd>
        </button>
        <Alerts />
        <Button variant="ghost" size="icon" onClick={toggle} aria-label={dark ? "Use the light theme" : "Use the dark theme"} title={dark ? "Light theme" : "Dark theme"}>
          {dark ? <Sun aria-hidden /> : <Moon aria-hidden />}
        </Button>
      </header>
      <main className="min-w-0 flex-1 px-4 py-5 lg:px-6 lg:py-6">
        <div className="mx-auto w-full max-w-[1280px]">
          <div className="mb-5">
            <h1 className="text-[22px] font-semibold leading-7 tracking-[-0.02em] text-foreground sm:text-2xl sm:leading-8">{tab.title ?? tab.label}</h1>
            <p className="mt-1 max-w-[72ch] text-sm text-muted-foreground">{tab.about}</p>
          </div>
          <AdminArea id={tab.id} />
        </div>
      </main>
      <QuickJump open={jumping} onOpenChange={setJumping} />
    </SidebarInset>
  );
}

/** Checks that need a look, and requests nobody has answered. Nothing here is invented or stored. */
function Alerts() {
  const fresh = { staleTime: 60_000 };
  const health = useHealth();
  const tickets = trpc.admin.tickets.useQuery(undefined, fresh);
  const checks = (health.data ?? []).filter(check => check.state !== "ok");
  const waiting = (tickets.data ?? []).filter(ticket => ticket.status === "open").length;
  const total = checks.length + (waiting ? 1 : 0);
  const item = (key: string, tab: AdminTab, title: string, text: string) => (
    <DropdownMenuItem key={key} asChild>
      <Link href={tabLink(tab)} className="flex-col items-start gap-0.5 no-underline">
        <span className="font-medium text-foreground">{title}</span>
        <span className="line-clamp-2 text-xs text-muted-foreground">{text}</span>
      </Link>
    </DropdownMenuItem>
  );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="relative" aria-label={total ? `Alerts, ${total} to look at` : "Alerts"}>
          <Bell aria-hidden />
          {total > 0 && (
            <span aria-hidden className="absolute right-0.5 top-0.5 grid h-4 min-w-4 place-items-center rounded-full bg-destructive px-1 text-xs font-semibold leading-none text-destructive-foreground">{total}</span>
          )}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-[70svh] w-80 max-w-[calc(100vw-1rem)] overflow-y-auto">
        <DropdownMenuLabel>To look at</DropdownMenuLabel>
        <DropdownMenuSeparator />
        {waiting > 0 && item("tickets", "support", "Support", `${waiting} open ${waiting === 1 ? "request" : "requests"}`)}
        {checks.map(check => item(check.name, "health", check.name, check.detail))}
        {total === 0 && (
          <p className="px-2 py-4 text-center text-[13px] text-muted-foreground">
            {health.error || tickets.error ? "Couldn't check right now." : health.isLoading ? "Checking…" : "Nothing needs a look."}
          </p>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
