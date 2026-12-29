import { Link } from "wouter";
import { openConsentBanner, analyticsAvailable } from "@/lib/analytics";
import { RESOURCES } from "./navLinks";

type Item = { label: string; href: string; external?: boolean };

const GROUPS: { title: string; links: Item[] }[] = [
  {
    title: "Product",
    links: [
      { label: "AI resume builder", href: "/ai-resume-builder" },
      { label: "Job discovery", href: "/jobs" },
      { label: "Hiring snapshot", href: "/market" },
      { label: "Career assistant", href: "/assistant" },
      { label: "Interview preparation", href: "/interview" },
      { label: "Application tracker", href: "/job-application-tracker" },
      { label: "Pricing", href: "/pricing" },
    ],
  },
  { title: "Resources", links: RESOURCES.filter(r => r.href !== "/ai-resume-builder" && r.href !== "/job-application-tracker") },
  {
    title: "Company and legal",
    links: [
      { label: "About HexaStack Solutions", href: "https://www.hexastacksolutions.com", external: true },
      { label: "Contact and support", href: "/contact" },
      { label: "Privacy Policy", href: "/privacy" },
      { label: "Terms of Service", href: "/terms" },
      { label: "Cookie Policy", href: "/cookies" },
      { label: "Refund Policy", href: "/refund" },
    ],
  },
];

const linkClass = "flex min-h-11 items-center text-sm text-white/75 no-underline hover:text-white hover:underline";

export default function SiteFooter() {
  return (
    <footer aria-label="Site footer" className="bg-[#1D1D1F] text-white">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-8">
        <div className="grid gap-10 border-b border-white/10 pb-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <p className="font-display text-2xl font-semibold">HexaCV</p>
            <p className="mt-2 max-w-[260px] text-sm leading-relaxed text-white/75">
              Your AI-powered career growth platform, for early-career tech roles in India.
            </p>
          </div>
          {GROUPS.map(group => (
            <nav key={group.title} aria-label={group.title}>
              <h2 className="mb-2 text-sm font-semibold text-[#6CB6FF]">{group.title}</h2>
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
              {group.title === "Company and legal" && analyticsAvailable && (
                <button type="button" onClick={openConsentBanner} className={`${linkClass} w-full text-left`}>
                  Cookie settings
                </button>
              )}
            </nav>
          ))}
        </div>
        <p className="pt-8 text-sm text-white/65">© {new Date().getFullYear()} HexaStack Solutions. All rights reserved.</p>
      </div>
    </footer>
  );
}
