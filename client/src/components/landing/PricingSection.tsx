/** Plans as the server sets them; the built-in defaults until it answers. */
import { Link } from "wouter";
import { Check } from "lucide-react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { DEFAULT_PLANS, rupees } from "@shared/plans";
import { block, h2, lead, press, textLink } from "./styles";

const BOTH = ["Job search and skill matching", "Saved jobs and application tracker", "Resume builder with PDF and Word export"];

export default function PricingSection() {
  const plans = trpc.billing.plans.useQuery(undefined, { placeholderData: DEFAULT_PLANS });
  const { free, pro } = plans.data ?? DEFAULT_PLANS;
  // Until the server answers (and in the prerendered page), no price is shown that it may not charge.
  const known = !plans.isPlaceholderData && !!plans.data;
  const cards = [
    {
      name: "Free",
      price: "₹0",
      period: "no time limit",
      lines: [`${free.creditsPerMonth} AI credits every month`, ...BOTH],
      cta: { label: "Create a free account", href: "/register", variant: "outline" as const },
    },
    {
      name: "Pro pass",
      price: known ? rupees(pro.pricePaise) : "…",
      period: known ? `for ${pro.days} days, paid once` : "paid once",
      lines: [`${pro.credits} AI credits for the ${pro.days} days`, "Everything in Free", "Never renews by itself"],
      cta: { label: "Get the Pro pass", href: "/dashboard/billing", variant: "accent" as const },
    },
  ];
  return (
    <section id="pricing" aria-labelledby="pricing-title" className={block}>
      <h2 id="pricing-title" className={h2}>Free to start. One pass when you're applying hard.</h2>
      <p className={lead}>
        One credit tailors one application, builds one resume, writes one learning plan, gives one set of five interview
        questions with feedback, or covers 10 assistant messages. A failed AI task returns it.
      </p>
      <div className="mt-10 grid max-w-4xl gap-4 md:grid-cols-2">
        {cards.map(plan => (
          <article
            key={plan.name}
            className={`flex flex-col rounded-3xl border bg-card p-7 ${plan.cta.variant === "accent" ? "border-accent shadow-[var(--shadow-card)]" : "border-border"}`}
          >
            <h3 className="font-display text-xl font-semibold">{plan.name}</h3>
            <p className="mt-3 flex flex-wrap items-baseline gap-x-2">
              <span className="font-display text-5xl font-bold">{plan.price}</span>
              <span className="text-sm text-muted-foreground">{plan.period}</span>
            </p>
            <ul className="mb-6 mt-5 space-y-2.5">
              {plan.lines.map(item => (
                <li key={item} className="flex items-start gap-2.5 text-sm">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
                  {item}
                </li>
              ))}
            </ul>
            <Button asChild variant={plan.cta.variant} className={`mt-auto h-12 ${press}`}>
              <Link href={plan.cta.href}>{plan.cta.label}</Link>
            </Button>
          </article>
        ))}
      </div>
      <Link href="/pricing" className={`mt-4 ${textLink}`}>See full pricing and refunds</Link>
    </section>
  );
}
