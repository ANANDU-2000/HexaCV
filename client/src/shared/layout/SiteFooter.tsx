import { Link } from "wouter";
import { openConsentBanner, analyticsAvailable } from "@/lib/analytics";
import { SEO_PAGES } from "@/lib/marketing";

const footerLinks = {
  product: [
    { label: "Find jobs", href: "/jobs" },
    { label: "Build a resume", href: "/builder/target" },
    { label: "Pricing", href: "/pricing" },
  ],
  guides: SEO_PAGES.map(page => ({ label: page.name, href: page.path })),
  legal: [
    { label: "Privacy Policy", href: "/privacy" },
    { label: "Terms of Service", href: "/terms" },
    { label: "Cookie Policy", href: "/cookies" },
    { label: "Refund Policy", href: "/refund" },
    { label: "Contact and support", href: "/contact" },
  ],
};

export default function SiteFooter() {
  return (
    <footer aria-label="Site footer" className="bg-[color:var(--ink)]">
      <div className="mx-auto px-4 py-12 sm:px-8" style={{ maxWidth: 1280 }}>
        <div className="grid grid-cols-1 gap-10 border-b border-white/10 pb-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="flex flex-col gap-3">
            <span className="font-display text-lg font-semibold text-white">HexaCV</span>
            <p className="max-w-[280px] text-sm leading-relaxed text-white/60">
              Job search assistant for early-career tech roles in India. Built by HexaStack Solutions.
            </p>
          </div>
          <div>
            <h4 className="mb-4 text-xs font-bold uppercase tracking-wider text-accent-warm">
              Product
            </h4>
            <div className="flex flex-col">
              {footerLinks.product.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  className="flex min-h-11 items-center text-sm font-medium text-white/60 no-underline hover:text-white"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
          <div>
            <h4 className="mb-4 text-xs font-bold uppercase tracking-wider text-accent-warm">
              Tools and guides
            </h4>
            <div className="flex flex-col">
              {footerLinks.guides.map((link) => (
                <Link
                  key={link.href}
                  href={link.href}
                  className="flex min-h-11 items-center text-sm font-medium text-white/60 no-underline hover:text-white"
                >
                  {link.label}
                </Link>
              ))}
            </div>
          </div>
          <div>
            <h4 className="mb-4 text-xs font-bold uppercase tracking-wider text-accent-warm">
              Legal
            </h4>
            <div className="flex flex-col">
              {footerLinks.legal.map((link) => (
                <Link
                  key={link.label}
                  href={link.href}
                  className="flex min-h-11 items-center text-sm font-medium text-white/60 no-underline hover:text-white"
                >
                  {link.label}
                </Link>
              ))}
              {analyticsAvailable && (
                <button
                  type="button"
                  onClick={openConsentBanner}
                  className="min-h-11 text-left text-sm font-medium text-white/60 hover:text-white"
                >
                  Cookie settings
                </button>
              )}
            </div>
          </div>
        </div>
        <p className="pt-8 text-center text-xs text-white/40 sm:text-left">
          © {new Date().getFullYear()} HexaStack Solutions. All rights reserved.
        </p>
      </div>
    </footer>
  );
}
