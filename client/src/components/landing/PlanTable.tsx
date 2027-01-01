/** Plans as the server sells them, side by side. Used on the home page and on Pricing. */
import { Link } from "wouter";
import { Check, Lock } from "lucide-react";
import { advertisedPerDay, DEFAULT_PLANS, offersFrom, rupees, type PaidTier } from "@shared/plans";
import { trpc } from "@/lib/trpc";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";

const INCLUDED = [
  "Job search with skill matching",
  "Saved jobs and application tracker",
  "CV builder with PDF and Word export",
];

const NOTE: Record<PaidTier, string> = {
  starter: "Try Auto Apply for a week",
  pro: "For an active month of applying",
  proPlus: "More applications for a wider search",
  sprint90: "90-day structured job-search sprint",
};

export function usePlanOffers() {
  const plans = trpc.billing.plans.useQuery(undefined, { placeholderData: DEFAULT_PLANS });
  // Until the server answers (and in the prerendered page), show no price it may not charge.
  const loading = plans.isPlaceholderData;
  return { free: plans.data?.free ?? DEFAULT_PLANS.free, offers: loading ? [] : offersFrom(plans.data), loading, failed: plans.isError };
}

const cell = "flex flex-col bg-card p-5";

export default function PlanTable({ heading: Heading = "h3" }: { heading?: "h2" | "h3" }) {
  const { free, offers, loading, failed } = usePlanOffers();
  return (
    <div>
      <div
        className="grid gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2 lg:grid-cols-[repeat(auto-fit,minmax(13rem,1fr))]"
      >
        <section aria-label="Free plan" className={cell}>
          <Heading className="type-title">Free</Heading>
          <p className="mt-3 text-[2rem] font-bold tracking-[-0.03em] tabular-nums">₹0</p>
          <p className="mt-1 text-sm text-muted-foreground">No time limit</p>
          <ul className="mb-6 mt-5 list-none space-y-2 text-sm">
            {!!free.sends && <li className="text-base font-semibold">Up to {free.sendsPerDay} applications a day</li>}
            {!!free.sends && <li>{free.sends} sent by Hexa, to try it</li>}
            <li>{free.creditsPerMonth} credits every month</li>
            <li>Everything listed below</li>
          </ul>
          <Button asChild variant="outline" className="mt-auto h-11">
            <Link href="/register">Create a free account</Link>
          </Button>
        </section>
        {offers.map(plan => (
          <section key={plan.tier} aria-label={`${plan.name} pass`} className={cell}>
            <Heading className="type-title">{plan.name}</Heading>
            <p className="mt-3 flex flex-wrap items-baseline gap-x-2">
              <span className="text-[2rem] font-bold tracking-[-0.03em] tabular-nums">{rupees(plan.pricePaise)}</span>
              <span className="text-sm text-muted-foreground">for {plan.days} days</span>
            </p>
            <p className="mt-1 text-sm text-muted-foreground">{NOTE[plan.tier]}</p>
            <ul className="mb-6 mt-5 list-none space-y-2 text-sm">
              <li>{plan.credits} credits for tailoring by hand</li>
              {plan.hasSends && <li className="text-base font-semibold">Up to {advertisedPerDay(plan.sendsPerDay)} applications a day</li>}
              {plan.hasSends && <li>Up to {plan.sends} sent by Hexa in all</li>}
              {plan.hasSends && <li>A tailored CV and email for each one</li>}
            </ul>
            <Button asChild variant={plan.tier === "pro" ? "default" : "outline"} className="mt-auto h-11">
              <Link href={`/dashboard/billing?tier=${plan.tier}`}>Get {plan.name}</Link>
            </Button>
          </section>
        ))}
        {loading &&
          [0, 1, 2, 3].map(i => (
            <div key={i} className={`${cell} min-h-72`} aria-hidden>
              <Skeleton className="h-6 w-20" />
              <Skeleton className="mt-4 h-9 w-28" />
              <Skeleton className="mt-6 h-4 w-full" />
              <Skeleton className="mt-3 h-4 w-3/4" />
            </div>
          ))}
      </div>
      {failed && (
        <p role="alert" className="mt-4 text-sm text-destructive">The paid passes didn't load. Reload the page to see them.</p>
      )}
      <ul className="mt-5 flex list-none flex-wrap gap-x-8 gap-y-2 text-sm">
        <li className="font-semibold">Every plan includes</li>
        {INCLUDED.map(item => (
          <li key={item} className="flex items-center gap-2 text-muted-foreground">
            <Check className="size-4 shrink-0 text-success" aria-hidden />
            {item}
          </li>
        ))}
      </ul>
      <p className="mt-4 flex items-start gap-2 text-sm text-muted-foreground">
        <Lock className="mt-0.5 size-4 shrink-0" aria-hidden />
        Paid once through Razorpay by UPI, card or net banking. A pass never renews by itself.
      </p>
    </div>
  );
}
