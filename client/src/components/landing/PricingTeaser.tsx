import { Link } from "wouter";
import { ArrowRight, Check } from "lucide-react";
import { DEFAULT_PLANS, rupees } from "@shared/plans";

const { free, pro } = DEFAULT_PLANS;

const BOTH = ["Job search and skill matching", "Saved jobs and application tracker", "CV builder with PDF and Word export"];

const PLANS = [
  { name: "Free", price: "₹0", period: "", highlight: false, lines: [...BOTH, `${free.creditsPerMonth} AI credits a month`] },
  {
    name: "Pro pass",
    price: rupees(pro.pricePaise),
    period: `for ${pro.days} days`,
    highlight: true,
    lines: [...BOTH, `${pro.credits} AI credits for the ${pro.days} days`],
  },
];

export default function PricingTeaser() {
  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        {PLANS.map(plan => (
          <div key={plan.name} className={`rounded-2xl border bg-card p-6 ${plan.highlight ? "border-accent-warm" : "border-border"}`}>
            <h3 className="font-display text-xl">{plan.name}</h3>
            <p className="mt-2">
              <span className="font-display text-4xl font-semibold">{plan.price}</span>
              {plan.period && <span className="ml-1.5 text-sm text-muted-foreground">{plan.period}</span>}
            </p>
            <ul className="mt-5 space-y-2.5">
              {plan.lines.map(line => (
                <li key={line} className="flex items-start gap-2.5 text-sm">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                  {line}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <p className="mt-4 text-sm text-muted-foreground">
        One credit tailors one application, builds one resume or runs one AI task. The pass is paid once and never renews by itself.
      </p>
      <Link href="/pricing" className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-primary no-underline">
        See full pricing <ArrowRight className="h-4 w-4" />
      </Link>
    </>
  );
}
