import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { Menu, Moon, Sun, X } from "lucide-react";
import { Button } from "@/shared/ui/button";
import { useAuth } from "@/_core/hooks/useAuth";
import Brand from "@/shared/ui/Brand";
import MobileNavigation from "./MobileNavigation";
import { NAV_LINKS } from "./navLinks";

export function SiteBrand({ onClick, intro }: { onClick?: () => void; intro?: boolean }) {
  return (
    <Link href="/" aria-label="HexaCV home" className="hx-press flex min-h-11 items-center no-underline" onClick={onClick}>
      <Brand intro={intro} />
    </Link>
  );
}

const navItem =
  "hx-press relative inline-flex h-10 items-center gap-1 rounded-lg px-3 text-[15px] font-medium text-muted-foreground no-underline outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-[current]:text-foreground";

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
            : "border-[color:var(--border-subtle)] bg-background"
        }`}
      >
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-4 px-5 sm:px-8">
          <SiteBrand intro={overlay} onClick={() => setMenuOpen(false)} />

          <nav className="hidden items-center gap-0.5 lg:flex" aria-label="Main">
            {NAV_LINKS.map(link => (
              <a
                key={link.label}
                href={link.href}
                aria-current={current(link.href)}
                className={navItem}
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
                className="hx-press hidden size-10 items-center justify-center rounded-lg sm:inline-flex text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                {theme.dark ? <Sun className="h-4 w-4" aria-hidden /> : <Moon className="h-4 w-4" aria-hidden />}
              </button>
            )}
            {showAuth && !isAuthenticated && (
              <>
                <Link
                  href="/login"
                  className="hx-press hidden h-10 items-center rounded-lg px-3 text-[15px] font-medium text-foreground no-underline hover:bg-muted hover:text-foreground md:inline-flex"
                >
                  Sign in
                </Link>
                <Button asChild className="text-[15px]">
                  <Link href="/onboarding">Start free</Link>
                </Button>
              </>
            )}
            {showAuth && isAuthenticated && (
              <>
                <Button asChild variant="outline">
                  <Link href="/dashboard">Dashboard</Link>
                </Button>
                <button
                  type="button"
                  onClick={() => logout()}
                  className="hx-press hidden h-10 items-center rounded-lg px-3 text-[15px] font-medium text-muted-foreground hover:bg-muted hover:text-foreground md:inline-flex"
                >
                  Sign out
                </button>
              </>
            )}
            <button
              ref={menuButton}
              type="button"
              className="hx-press inline-flex size-11 items-center justify-center rounded-lg hover:bg-muted lg:hidden"
              aria-label="Menu"
              aria-expanded={menuOpen}
              aria-controls="mobile-nav"
              onClick={() => setMenuOpen(v => !v)}
            >
              {menuOpen ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
            </button>
          </div>
        </div>
        {menuOpen && <MobileNavigation signedIn={isAuthenticated} showAuth={showAuth} onNavigate={() => setMenuOpen(false)} />}
      </header>
      {overlay && <div className="h-16" aria-hidden="true" />}
    </>
  );
}
