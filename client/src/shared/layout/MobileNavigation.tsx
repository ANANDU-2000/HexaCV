import { Link } from "wouter";
import { Button } from "@/shared/ui/button";
import { NAV_LINKS, RESOURCES } from "./navLinks";

const item = "hx-press flex min-h-11 items-center rounded-xl px-3 text-base font-medium text-foreground no-underline hover:bg-muted";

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
      className="hx-panel-in max-h-[calc(100dvh-4rem)] overflow-y-auto border-b border-border bg-background/95 px-4 pb-6 pt-2 backdrop-blur-xl lg:hidden"
    >
      <div className="space-y-0.5">
        {NAV_LINKS.map(link => (
          <a key={link.label} href={link.href} onClick={onNavigate} className={item}>
            {link.label}
          </a>
        ))}
      </div>
      <div className="mt-4 border-t border-border-subtle pt-3">
        <p className="px-3 pb-1 text-xs font-semibold text-muted-foreground">Resources</p>
        <div className="grid gap-0.5 sm:grid-cols-2">
          {RESOURCES.map(link => (
            <a key={link.href} href={link.href} onClick={onNavigate} className="hx-press flex min-h-11 items-center rounded-xl px-3 text-[15px] text-muted-foreground no-underline hover:bg-muted hover:text-foreground">
              {link.label}
            </a>
          ))}
        </div>
      </div>
      {showAuth && (
        <div className="mt-4 grid gap-2 border-t border-border-subtle pt-4">
          {signedIn ? (
            <Button asChild className="h-12 text-base">
              <Link href="/dashboard" onClick={onNavigate}>Open dashboard</Link>
            </Button>
          ) : (
            <>
              <Button asChild className="h-12 text-base">
                <Link href="/register" onClick={onNavigate}>Join now</Link>
              </Button>
              <Button asChild variant="outline" className="h-12 text-base">
                <Link href="/login" onClick={onNavigate}>Sign in</Link>
              </Button>
            </>
          )}
        </div>
      )}
    </nav>
  );
}
