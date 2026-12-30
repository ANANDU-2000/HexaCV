import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { Layers, Menu, Moon, Sun, X } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { useAuth } from "@/_core/hooks/useAuth";
import MobileNavigation from "./MobileNavigation";
import { NAV_LINKS } from "./navLinks";

export function SiteBrand({ onClick }: { onClick?: () => void }) {
  return (
    <Link href="/" className="apple-press flex min-h-10 items-center gap-2 no-underline" onClick={onClick}>
      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-foreground text-background" aria-hidden="true">
        <Layers className="h-3.5 w-3.5" strokeWidth={2} />
      </div>
      <span className="font-display text-[17px] font-semibold tracking-[-0.025em] text-foreground">HexaCV</span>
    </Link>
  );
}

/** Tracks home-page section visibility for active nav state. */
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

type SiteHeaderProps = {
  variant?: "solid" | "scroll-blur";
  showAuth?: boolean;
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
    const onScroll = () => setScrolled(window.scrollY > 12);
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
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[60] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2.5 focus:text-primary-foreground">
        Skip to content
      </a>
      <header
        className={`${overlay ? "fixed" : "sticky"} left-0 right-0 top-0 z-50 border-b transition-all duration-300 ${
          clear
            ? "border-transparent bg-transparent"
            : "apple-glass border-[color:var(--border-subtle)]"
        }`}
      >
        <div className="mx-auto flex h-[54px] max-w-[1160px] items-center justify-between gap-4 px-5 sm:px-8">
          <SiteBrand onClick={() => setMenuOpen(false)} />

          <nav className="hidden items-center gap-7 md:flex" aria-label="Main">
            {NAV_LINKS.map(link => (
              <a
                key={link.label}
                href={link.href}
                aria-current={current(link.href)}
                className="apple-press relative inline-flex h-8 items-center text-[13px] font-medium tracking-[-0.01em] text-muted-foreground no-underline hover:text-foreground aria-[current]:text-foreground"
              >
                {link.label}
              </a>
            ))}
          </nav>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {theme && (
              <button
                type="button"
                onClick={theme.toggle}
                aria-pressed={theme.dark}
                aria-label="Toggle dark theme"
                className="apple-press inline-flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {theme.dark ? <Sun className="h-4 w-4" aria-hidden /> : <Moon className="h-4 w-4" aria-hidden />}
              </button>
            )}
            {showAuth && !isAuthenticated && (
              <>
                <Link
                  href="/login"
                  className="apple-press hidden h-8 items-center rounded-full px-3 text-[13px] font-medium text-foreground/80 no-underline hover:bg-muted hover:text-foreground md:inline-flex"
                >
                  Sign in
                </Link>
                <Button asChild size="sm" className="apple-pill h-8 bg-primary px-4 text-[13px] font-medium text-primary-foreground hover:bg-[var(--primary-hover)]">
                  <Link href="/register">Start free</Link>
                </Button>
              </>
            )}
            {showAuth && isAuthenticated && (
              <>
                <Button asChild variant="outline" size="sm" className="apple-pill h-8 px-3.5 text-[13px]">
                  <Link href="/dashboard">Dashboard</Link>
                </Button>
                <button
                  type="button"
                  onClick={() => logout()}
                  className="apple-press hidden h-8 items-center rounded-full px-3 text-[13px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground md:inline-flex"
                >
                  Sign out
                </button>
              </>
            )}
            <button
              ref={menuButton}
              type="button"
              className="apple-press inline-flex h-9 w-9 items-center justify-center rounded-full hover:bg-muted md:hidden"
              aria-label="Menu"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              onClick={() => setMenuOpen(v => !v)}
            >
              {menuOpen ? <X className="h-4.5 w-4.5" aria-hidden /> : <Menu className="h-4.5 w-4.5" aria-hidden />}
            </button>
          </div>
        </div>
        {menuOpen && <MobileNavigation signedIn={isAuthenticated} showAuth={showAuth} onNavigate={() => setMenuOpen(false)} />}
      </header>
      {overlay && <div className="h-[54px]" aria-hidden="true" />}
    </>
  );
}
