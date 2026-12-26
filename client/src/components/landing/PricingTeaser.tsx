import { Link } from 'wouter';
import { ArrowRight, CheckCircle2, Download, Sparkles } from 'lucide-react';
import { DEFAULT_PLANS, rupees } from '@shared/plans';

const { free, pro } = DEFAULT_PLANS;

const TIERS = [
  {
    name: 'Free',
    price: '₹0',
    period: '',
    desc: `${free.creditsPerMonth} credits every month for tailored applications, resume builds and AI checks.`,
    badge: 'Free',
    highlight: false,
    icon: Sparkles,
  },
  {
    name: 'Pro pass',
    price: rupees(pro.pricePaise),
    period: ` / ${pro.days} days`,
    desc: `${pro.credits} credits. Paid once, never renews by itself.`,
    badge: 'Pro',
    highlight: true,
    icon: CheckCircle2,
  },
  {
    name: 'PDF + Word',
    price: 'Included',
    period: '',
    desc: 'Every resume exports as an ATS-friendly PDF and a Word file for quick edits.',
    badge: '',
    highlight: false,
    icon: Download,
  },
];

export default function PricingTeaser() {
  return (
    <section
      aria-label="Pricing overview"
      className="mx-auto px-4 sm:px-8"
      style={{ maxWidth: 960, paddingTop: 72, paddingBottom: 72 }}
    >
      <div className="mb-10 text-center">
        <h2 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
          Simple pricing, no auto-renewal
        </h2>
        <p className="mx-auto mt-3 max-w-xl text-base text-muted-foreground">
          Start free. Get a Pro pass when you're applying to many jobs.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {TIERS.map((tier) => (
          <div
            key={tier.name}
            className={`relative rounded-2xl border bg-card p-6 text-center ${
              tier.highlight ? 'border-accent-warm' : 'border-border'
            }`}
          >
            {tier.badge && (
              <span
                className={`absolute right-4 top-4 rounded-full px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider ${
                  tier.highlight
                    ? 'bg-accent-warm/10 text-accent-warm'
                    : 'bg-[color:var(--success)]/10 text-[color:var(--success)]'
                }`}
              >
                {tier.badge}
              </span>
            )}
            <tier.icon className="mx-auto h-5 w-5 text-muted-foreground/70" strokeWidth={1.75} />
            <p className="mt-3 text-sm font-bold uppercase tracking-widest text-muted-foreground/70">
              {tier.name}
            </p>
            <p className="mt-2 text-3xl font-extrabold text-foreground">
              {tier.price}
              {tier.period && (
                <span className="text-sm font-normal text-muted-foreground">
                  {tier.period}
                </span>
              )}
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {tier.desc}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-8 text-center">
        <Link
          href="/pricing"
          className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-primary no-underline"
        >
          See full pricing
          <ArrowRight className="h-4 w-4" strokeWidth={1.75} />
        </Link>
      </div>
    </section>
  );
}
