import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import { Menu, Moon, Sun, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/_core/hooks/useAuth";
import Brand from "@/shared/ui/Brand";
import MobileNavigation from "./MobileNavigation";
import { NAV_LINKS } from "./navLinks";

export function SiteBrand({ onClick, site, className }: { onClick?: () => void; site?: boolean; className?: string }) {
  return (
    <Link href="/" aria-label="HexaCV home" className={cn("hx-press flex min-h-11 items-center rounded-lg no-underline outline-none focus-visible:ring-2 focus-visible:ring-ring", className)} onClick={onClick}>
      <Brand site={site} />
    </Link>
  );
}

const pill = "hx-press inline-flex h-11 items-center justify-center rounded-full px-5 text-[15px] no-underline outline-none";

/** The bar's colours: on the green first screen, and on an ordinary page. */
const LOUD = {
  bar: "border-transparent bg-loud text-white",
  brand: "text-white [--mark:#fff] focus-visible:ring-white",
  links: "bg-[#086A43]",
  link: "text-white hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white aria-[current]:bg-white aria-[current]:text-coal",
  quiet: "font-semibold text-white hover:bg-white/15 focus-visible:ring-2 focus-visible:ring-white",
  main: "bg-white font-bold text-coal hover:bg-sun focus-visible:ring-4 focus-visible:ring-sun",
};
const PLAIN = {
  bar: "border-[color:var(--border-subtle)] bg-background text-foreground",
  brand: "text-foreground",
  links: "bg-muted",
  link: "text-foreground hover:bg-card focus-visible:ring-2 focus-visible:ring-ring aria-[current]:bg-card aria-[current]:text-primary-dark aria-[current]:shadow-sm",
  quiet: "font-semibold text-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
  main: "bg-primary font-bold text-primary-foreground hover:bg-[color:var(--primary-hover)] focus-visible:ring-4 focus-visible:ring-ring/40",
};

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
  /** Green like the first screen until it has scrolled away. */
  loud?: boolean;
};

export default function SiteHeader({ variant = "solid", showAuth = true, theme, loud }: SiteHeaderProps) {
  const { isAuthenticated, logout } = useAuth();
  const [location] = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const section = useSectionOnScreen(location === "/");
  const overlay = variant === "scroll-blur";

  useEffect(() => {
    if (!overlay && !loud) return;
    const onScroll = () => {
      const hero = loud && document.querySelector("main > section");
      setScrolled(hero ? hero.getBoundingClientRect().bottom < 72 : window.scrollY > 12);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, [overlay, loud]);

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
  const look = loud && !scrolled ? LOUD : PLAIN;

  return (
    <>
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-[60] focus:rounded-full focus:bg-primary focus:px-4 focus:py-2.5 focus:text-primary-foreground">
        Skip to content
      </a>
      <header
        className={`hx-bar ${overlay ? "fixed" : "sticky"} left-0 right-0 top-0 z-50 border-b transition-colors duration-300 ${
          clear
            ? "border-transparent bg-transparent text-foreground"
            : look.bar
        }`}
      >
        <div className="mx-auto flex h-16 max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-8 lg:h-[4.5rem]">
          <SiteBrand site className={look.brand} onClick={() => setMenuOpen(false)} />

          <nav className={cn("hidden items-center gap-1 rounded-full p-1 transition-colors duration-300 lg:flex", look.links)} aria-label="Main">
            {NAV_LINKS.map(link => (
              <a
                key={link.label}
                href={link.href}
                aria-current={current(link.href)}
                className={cn("hx-press inline-flex h-10 items-center rounded-full px-[1.125rem] text-[15px] font-semibold no-underline outline-none", look.link)}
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
                className={cn(pill, look.quiet, "hidden w-11 px-0 sm:inline-flex")}
              >
                {theme.dark ? <Sun className="size-[1.125rem]" aria-hidden /> : <Moon className="size-[1.125rem]" aria-hidden />}
              </button>
            )}
            {showAuth && !isAuthenticated && (
              <>
                <Link
                  href="/login"
                  className={cn(pill, look.quiet, "hidden md:inline-flex")}
                >
                  Sign in
                </Link>
                <Link href="/onboarding" className={cn(pill, look.main)}>Start free</Link>
              </>
            )}
            {showAuth && isAuthenticated && (
              <>
                <Link href="/dashboard" className={cn(pill, look.main)}>Dashboard</Link>
                <button
                  type="button"
                  onClick={() => logout()}
                  className={cn(pill, look.quiet, "hidden md:inline-flex")}
                >
                  Sign out
                </button>
              </>
            )}
            <button
              ref={menuButton}
              type="button"
              className={cn(pill, look.quiet, "w-11 px-0 lg:hidden")}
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
      {overlay && <div className="h-16 lg:h-[4.5rem]" aria-hidden="true" />}
    </>
  );
}
