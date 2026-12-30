import { Link } from "wouter";
import { Layers } from "lucide-react";
import { openConsentBanner, analyticsAvailable } from "@/lib/analytics";
import { RESOURCES } from "./navLinks";

type Item = { label: string; href: string; external?: boolean };

const GROUPS: { title: string; links: Item[] }[] = [
  {
    title: "Product",
    links: [
      { label: "Verified jobs", href: "/jobs" },
      { label: "AI resume builder", href: "/ai-resume-builder" },
      { label: "Auto Apply & Gmail", href: "/auto-apply" },
      { label: "Application tracker", href: "/job-application-tracker" },
      { label: "Hiring snapshot", href: "/market" },
      { label: "Career assistant", href: "/assistant" },
      { label: "Interview preparation", href: "/interview" },
      { label: "Pricing", href: "/pricing" },
    ],
  },
  {
    title: "Guides & resources",
    links: RESOURCES.filter(r => r.href !== "/ai-resume-builder" && r.href !== "/job-application-tracker"),
  },
  {
    title: "Compare",
    links: [
      { label: "HexaCV vs Arya", href: "/vs/arya" },
      { label: "HexaCV vs FastApply", href: "/vs/fastapply" },
      { label: "HexaCV vs LazyApply", href: "/vs/lazyapply" },
      { label: "HexaCV vs Simplify", href: "/vs/simplify" },
    ],
  },
  {
    title: "Company & legal",
    links: [
      { label: "HexaStack Solutions", href: "https://www.hexastacksolutions.com", external: true },
      { label: "Contact & support", href: "/contact" },
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms of Service", href: "/terms" },
      { label: "Cookie Policy", href: "/cookies" },
      { label: "Refund Policy", href: "/refund" },
    ],
  },
];

const linkClass =
  "flex min-h-7 items-center text-[12.5px] text-muted-foreground no-underline transition-colors hover:text-foreground";

export default function SiteFooter() {
  return (
    <footer aria-label="Site footer" className="border-t border-border-subtle bg-surface-warm text-foreground">
      <div className="mx-auto max-w-[1080px] px-5 py-12 sm:px-8">
        <div className="grid gap-10 border-b border-border/60 pb-10 sm:grid-cols-2 lg:grid-cols-[1.35fr_1fr_1fr_1fr_1fr]">
          <div>
            <Link href="/" className="apple-press inline-flex items-center gap-2 no-underline">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-foreground text-background" aria-hidden>
                <Layers className="h-3.5 w-3.5" strokeWidth={2} />
              </span>
              <span className="font-display text-[15px] font-semibold tracking-[-0.02em] text-foreground">HexaCV</span>
            </Link>
            <p className="mt-3 max-w-[230px] text-[12.5px] leading-relaxed text-muted-foreground">
              We find &amp; apply honestly through your own Gmail. You stay ready for the interview call.
            </p>
          </div>
          {GROUPS.map(group => (
            <nav key={group.title} aria-label={group.title}>
              <h2 className="mb-2.5 text-[12px] font-semibold tracking-[-0.01em] text-foreground">{group.title}</h2>
              <div className="space-y-0.5">
                {group.links.map(link =>
                  link.external ? (
                    <a key={link.href} href={link.href} target="_blank" rel="noopener noreferrer" className={linkClass}>
                      {link.label}
                    </a>
                  ) : (
                    <Link key={link.label} href={link.href} className={linkClass}>
                      {link.label}
                    </Link>
                  )
                )}
                {group.title === "Company & legal" && analyticsAvailable && (
                  <button type="button" onClick={openConsentBanner} className={`${linkClass} w-full text-left`}>
                    Cookie settings
                  </button>
                )}
              </div>
            </nav>
          ))}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-5 text-[12px] text-muted-foreground">
          <p>Copyright © {new Date().getFullYear()} HexaStack Solutions. All rights reserved.</p>
          <p>Built for early-career candidates across India.</p>
        </div>
      </div>
    </footer>
  );
}
