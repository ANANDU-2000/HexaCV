/** Free baseline strip + balanced 4-column one-time UPI pass grid. */
import { Link } from "wouter";
import { Check } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { DEFAULT_PLANS, offersFrom, rupees } from "@shared/plans";
import { block, h2, lead, textLink } from "./styles";

export default function PricingSection() {
  const plans = trpc.billing.plans.useQuery(undefined, { placeholderData: DEFAULT_PLANS });
  const free = plans.data?.free ?? DEFAULT_PLANS.free;
  const offers = plans.isPlaceholderData ? [] : offersFrom(plans.data);

  return (
    <section id="pricing" aria-labelledby="pricing-title" className="border-t border-border bg-background">
      <div className={block}>
        <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
          <div>
            <h2 id="pricing-title" className={h2}>Free to start. One UPI pass when applying hard.</h2>
            <p className={lead}>
              Paid once, never auto-renews. Sends count only when Gmail accepts, and unused sends carry over to your next
              pass.
            </p>
          </div>
          <Link href="/pricing" className={`${textLink} shrink-0`}>Full plan comparison →</Link>
        </div>

        {/* Baseline Free plan — keeps the paid passes in a clean, readable 4-col grid */}
        <div className="mt-8 flex flex-col justify-between gap-4 rounded-xl border border-border bg-muted/50 px-5 py-4 sm:flex-row sm:items-center">
          <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
            <span className="text-sm font-semibold text-foreground">Free</span>
            <span className="font-display text-2xl font-semibold tabular-nums text-foreground">₹0</span>
            <span className="text-sm text-muted-foreground">
              {free.creditsPerMonth} AI credits/month · job search, skill matching, tracker &amp; PDF/DOCX export
            </span>
          </div>
          <Button asChild variant="outline" size="default" className="shrink-0">
            <Link href="/register">Create free account</Link>
          </Button>
        </div>

        {offers.length > 0 && (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {offers.map(plan => {
              const featured = plan.tier === "pro";
              return (
                <article
                  key={plan.tier}
                  className={`flex flex-col rounded-xl border p-5 ${
                    featured
                      ? "border-primary/40 bg-[color:var(--highlight-wash)]"
                      : "border-border bg-card"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-semibold text-foreground">{plan.name}</h3>
                    {featured && (
                      <span className="rounded-md bg-[color:var(--primary-soft)] px-2 py-0.5 text-[11px] font-medium text-[color:var(--primary-dark)]">
                        Popular
                      </span>
                    )}
                  </div>
                  <p className="mt-3 flex items-baseline gap-1.5">
                    <span className="font-display text-3xl font-semibold tabular-nums text-foreground">
                      {rupees(plan.pricePaise)}
                    </span>
                    <span className="text-xs text-muted-foreground">/ {plan.days} days</span>
                  </p>
                  <ul className="mb-5 mt-4 space-y-2 border-t border-[color:var(--border-subtle)] pt-4 text-sm text-foreground">
                    {plan.hasSends && (
                      <li className="flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                        <span className="tabular-nums">{plan.sends} Auto Apply sends ({plan.sendsPerDay}/day)</span>
                      </li>
                    )}
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                      <span className="tabular-nums">{plan.credits} AI credits</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                      <span>One-time, no auto-renew</span>
                    </li>
                  </ul>
                  <Button asChild variant={featured ? "default" : "outline"} className="mt-auto w-full">
                    <Link href={`/dashboard/billing?tier=${plan.tier}`}>Get {plan.name}</Link>
                  </Button>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
