import { Link } from "wouter";
import Brand from "@/shared/ui/Brand";
import { openConsentBanner, analyticsAvailable } from "@/lib/analytics";
import { GUIDES } from "./navLinks";

type Item = { label: string; href: string; external?: boolean };

const GROUPS: { title: string; links: Item[] }[] = [
  {
    title: "Product",
    links: [
      { label: "Find jobs", href: "/jobs" },
      { label: "Auto Apply", href: "/auto-apply-jobs" },
      { label: "AI resume builder", href: "/ai-resume-builder" },
      { label: "Application tracker", href: "/job-application-tracker" },
      { label: "Companies hiring", href: "/companies" },
      { label: "Hiring snapshot", href: "/market" },
      { label: "Career assistant", href: "/assistant" },
      { label: "Interview preparation", href: "/interview" },
      { label: "Pricing", href: "/pricing" },
    ],
  },
  {
    title: "Guides",
    links: GUIDES.filter(guide => !["/auto-apply-jobs", "/ai-resume-builder", "/job-application-tracker"].includes(guide.href)),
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
  "flex min-h-8 items-center text-sm pointer-coarse:min-h-11 text-muted-foreground no-underline transition-colors hover:text-foreground";

export default function SiteFooter() {
  return (
    <footer aria-label="Site footer" className="border-t border-border-subtle bg-surface-warm text-foreground">
      <div className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8">
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 border-b border-border pb-10 sm:gap-10 [&>:first-child]:max-sm:col-span-2 lg:grid-cols-[1.35fr_1fr_1fr_1fr_1fr]">
          <div>
            <Link href="/" aria-label="HexaCV home" className="hx-press inline-flex min-h-11 items-center no-underline">
              <Brand />
            </Link>
            <p className="mt-3 max-w-[26ch] text-sm leading-relaxed text-muted-foreground">
              Finds jobs that fit, writes a CV for each one and applies by email from your Gmail.
            </p>
          </div>
          {GROUPS.map(group => (
            <nav key={group.title} aria-label={group.title}>
              <h2 className="mb-2 text-sm font-semibold text-foreground">{group.title}</h2>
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
        <div className="flex flex-wrap items-center justify-between gap-2 pt-5 text-[13px] text-muted-foreground">
          <p>Copyright © {new Date().getFullYear()} HexaStack Solutions. All rights reserved.</p>
          <p>Built for job seekers across India.</p>
        </div>
      </div>
    </footer>
  );
}
