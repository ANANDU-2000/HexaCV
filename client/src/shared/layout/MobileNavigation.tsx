import { Link } from "wouter";
import { Button } from "@/shared/ui/button";
import { NAV_LINKS, RESOURCES } from "./navLinks";

const item = "flex min-h-12 items-center rounded-lg px-2 text-base font-medium text-foreground no-underline hover:bg-muted";

export default function MobileNavigation({
  signedIn,
  showAuth,
  onNavigate,
}: {
  signedIn: boolean;
  showAuth: boolean;
  onNavigate: () => void;
}) {
  return (
    <nav
      id="mobile-nav"
      aria-label="Menu"
      className="rise-in max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-border bg-background px-4 pb-6 pt-2 lg:hidden"
    >
      {NAV_LINKS.map(link => (
        <a key={link.label} href={link.href} onClick={onNavigate} className={item}>
          {link.label}
        </a>
      ))}
      <p className="mt-3 px-2 text-sm font-semibold text-muted-foreground">Resources</p>
      {RESOURCES.map(link => (
        <a key={link.href} href={link.href} onClick={onNavigate} className={item}>
          {link.label}
        </a>
      ))}
      {showAuth && (
        <div className="mt-4 grid gap-2">
          {signedIn ? (
            <Button asChild variant="accent" className="h-12">
              <Link href="/dashboard" onClick={onNavigate}>Dashboard</Link>
            </Button>
          ) : (
            <>
              <Button asChild variant="accent" className="h-12">
                <Link href="/register" onClick={onNavigate}>Get started free</Link>
              </Button>
              <Button asChild variant="outline" className="h-12">
                <Link href="/login" onClick={onNavigate}>Sign in</Link>
              </Button>
            </>
          )}
        </div>
      )}
    </nav>
  );
}
