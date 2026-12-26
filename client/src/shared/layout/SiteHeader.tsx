import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { ChevronDown, Layers, Menu, Moon, Sun, X } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { useAuth } from "@/_core/hooks/useAuth";
import MobileNavigation from "./MobileNavigation";
import { NAV_LINKS, RESOURCES } from "./navLinks";

export function SiteBrand({ onClick }: { onClick?: () => void }) {
  return (
    <Link href="/" className="flex min-h-11 items-center gap-2.5 no-underline" onClick={onClick}>
      <div className="flex h-8 w-8 items-center justify-center rounded-[var(--radius)] bg-primary" aria-hidden="true">
        <Layers className="h-4 w-4 text-primary-foreground" strokeWidth={1.75} />
      </div>
      <span className="font-display text-lg font-semibold tracking-tight text-primary">HexaCV</span>
    </Link>
  );
}

/** The home-page section on screen, for the underline in the navigation. */
function useSectionOnScreen(active: boolean) {
  const [id, setId] = useState("");
  useEffect(() => {
    if (!active || !("IntersectionObserver" in window)) return;
    const seen = new IntersectionObserver(
      entries => entries.forEach(e => e.isIntersecting && setId(e.target.id)),
      { rootMargin: "-45% 0px -50% 0px" }
    );
    document.querySelectorAll("main section").forEach(section => seen.observe(section));
    return () => seen.disconnect();
  }, [active]);
  return id;
}

/** A button that opens a list of links; closes on Escape or when focus leaves. */
function Resources() {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <div
      className="relative"
      onBlur={e => !e.currentTarget.contains(e.relatedTarget) && setOpen(false)}
      onKeyDown={e => {
        if (e.key !== "Escape") return;
        setOpen(false);
        button.current?.focus();
      }}
    >
      <button
        ref={button}
        type="button"
        aria-expanded={open}
        aria-controls="resources-menu"
        onClick={() => setOpen(v => !v)}
        className="inline-flex min-h-11 items-center gap-1 text-sm font-medium text-muted-foreground hover:text-foreground"
      >
        Resources
        <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <ul id="resources-menu" className="rise-in absolute right-0 top-full w-64 list-none rounded-2xl border border-border bg-popover p-2 shadow-[var(--shadow-float)]">
          {RESOURCES.map(link => (
            <li key={link.href}>
              <a href={link.href} onClick={() => setOpen(false)} className="flex min-h-11 items-center rounded-lg px-3 text-sm text-foreground no-underline hover:bg-muted">
                {link.label}
              </a>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

type SiteHeaderProps = {
  /** Marketing overlay vs in-flow sticky bar. Default solid so pages without hero padding stay usable. */
  variant?: "solid" | "scroll-blur";
  /** Log in / Dashboard / Sign out. Login and Register hide this to avoid duplicating their CTAs. */
  showAuth?: boolean;
  /** Shows a light and dark switch. */
  theme?: { dark: boolean; toggle: () => void };
};

export default function SiteHeader({ variant = "solid", showAuth = true, theme }: SiteHeaderProps) {
  const { isAuthenticated, logout } = useAuth();
  const [location] = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const section = useSectionOnScreen(location === "/");
  const overlay = variant === "scroll-blur";

  useEffect(() => {
    if (!overlay) return;
    const onScroll = () => setScrolled(window.scrollY > 20);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [overlay]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setMenuOpen(false);
      menuButton.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  const current = (href: string) => {
    if (href.startsWith("/#")) return location === "/" && section === href.slice(2) ? ("location" as const) : undefined;
    return location === href ? ("page" as const) : undefined;
  };
  const clear = overlay && !scrolled && !menuOpen;

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[60] focus:rounded-lg focus:bg-primary focus:px-4 focus:py-3 focus:text-primary-foreground">
        Skip to content
      </a>
      <header
        className={`${overlay ? "fixed" : "sticky"} left-0 right-0 top-0 z-50 border-b transition-colors duration-300 ${
          clear ? "border-transparent bg-transparent" : "border-border bg-background/95 backdrop-blur-md"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-8">
          <SiteBrand onClick={() => setMenuOpen(false)} />

          <nav className="hidden items-center gap-7 lg:flex" aria-label="Main">
            {NAV_LINKS.map(link => (
              <a
                key={link.label}
                href={link.href}
                aria-current={current(link.href)}
                className="relative inline-flex min-h-11 items-center text-sm font-medium text-muted-foreground no-underline transition-colors after:absolute after:inset-x-0 after:bottom-1.5 after:h-0.5 after:origin-left after:scale-x-0 after:bg-accent after:transition-transform hover:text-foreground hover:after:scale-x-100 aria-[current]:text-foreground aria-[current]:after:scale-x-100"
              >
                {link.label}
              </a>
            ))}
            <Resources />
          </nav>

          <div className="flex items-center gap-1 sm:gap-2">
            {theme && (
              <button type="button" onClick={theme.toggle} aria-pressed={theme.dark} aria-label="Dark theme" className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg hover:bg-muted">
                {theme.dark ? <Sun className="h-5 w-5" aria-hidden /> : <Moon className="h-5 w-5" aria-hidden />}
              </button>
            )}
            {showAuth && !isAuthenticated && (
              <>
                <Button asChild variant="ghost" className="hidden min-h-11 lg:inline-flex">
                  <Link href="/login">Sign in</Link>
                </Button>
                <Button asChild variant="accent" className="min-h-11 px-3 sm:px-4">
                  <Link href="/register">
                    <span className="hidden min-[420px]:inline">Get started free</span>
                    <span className="min-[420px]:hidden">Start free</span>
                  </Link>
                </Button>
              </>
            )}
            {showAuth && isAuthenticated && (
              <>
                <Button asChild variant="outline" className="min-h-11">
                  <Link href="/dashboard">Dashboard</Link>
                </Button>
                <Button variant="ghost" className="hidden min-h-11 text-muted-foreground lg:inline-flex" onClick={() => logout()}>
                  Sign out
                </Button>
              </>
            )}
            <button
              ref={menuButton}
              type="button"
              className="inline-flex min-h-11 min-w-11 items-center justify-center lg:hidden"
              aria-label="Menu"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              onClick={() => setMenuOpen(v => !v)}
            >
              {menuOpen ? <X className="h-5 w-5" aria-hidden /> : <Menu className="h-5 w-5" aria-hidden />}
            </button>
          </div>
        </div>
        {menuOpen && <MobileNavigation signedIn={isAuthenticated} showAuth={showAuth} onNavigate={() => setMenuOpen(false)} />}
      </header>
      {overlay && <div className="h-16" aria-hidden="true" />}
    </>
  );
}
