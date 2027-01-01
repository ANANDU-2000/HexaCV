import { Link } from "wouter";
import { advertisedPerDay, rupees } from "@shared/plans";
import { cn } from "@/lib/utils";
import { Button } from "@/shared/ui/button";
import { Skeleton } from "@/shared/ui/skeleton";
import { usePlanOffers } from "./PlanTable";
import { block, lead, textLink } from "./styles";

const box = "grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 bg-card p-5 md:block md:p-7";

/** Why it is safe to try, each true of the product today. */
const TRUST = [
  ["It can't read your inbox", "Its Google permission is to send email only."],
  ["Test it on yourself first", "In test mode, every email comes to you."],
  ["Money back in 7 days", "In full, if you used no credit from the pass."],
  ["Stop it any time", "One button pauses everything."],
];

/** The Auto Apply passes, short. The Pricing page has everything each one includes. */
export default function PricingSection() {
  const { free, offers, loading, failed } = usePlanOffers();
  const passes = offers.filter(offer => offer.hasSends).slice(0, 3);
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-16 bg-background">
      <div className={block}>
        <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-1">
          <div>
            <h2 id="pricing-title" className="loud-2">Pay once. <b>No auto-renewal.</b></h2>
            <p className={lead}>Job search, saved jobs and the tracker stay free.{free.sends ? ` Hexa's first ${free.sends} applications are free too.` : " A pass switches on Auto Apply."}</p>
          </div>
          <Link href="/pricing" className={textLink}>Compare every plan</Link>
        </div>
        <div className="mt-7 grid gap-[3px] overflow-hidden empty:hidden rounded-3xl border-[3px] border-coal bg-coal md:mt-10 md:grid-cols-3">
          {passes.map(plan => (
            <section key={plan.tier} aria-label={`${plan.name} pass`} className={cn(box, plan.tier === "pro" && "bg-sun text-coal [&_.text-muted-foreground]:text-coal")}>
              <div>
                <h3 className="type-title">{plan.name}</h3>
                <p className="mt-1 flex flex-wrap items-baseline gap-x-2 md:mt-3">
                  <span className="loud text-4xl font-extrabold leading-none tabular-nums md:text-6xl">{rupees(plan.pricePaise)}</span>
                  <span className="text-muted-foreground">for {plan.days} days</span>
                </p>
                <p className="mt-1 text-[15px] text-muted-foreground md:mt-3 md:text-base">Up to {advertisedPerDay(plan.sendsPerDay)} a day, {plan.sends} in all</p>
              </div>
              <Button asChild variant={plan.tier === "pro" ? "default" : "outline"} className="h-11 md:mt-6 md:w-full">
                <Link href={`/dashboard/billing?tier=${plan.tier}`}>Get {plan.name}</Link>
              </Button>
            </section>
          ))}
          {loading &&
            [0, 1, 2].map(i => (
              <div key={i} className="bg-card p-5 md:p-7" aria-hidden>
                <Skeleton className="h-6 w-20" />
                <Skeleton className="mt-3 h-9 w-28 md:h-12" />
                <Skeleton className="mt-3 h-5 w-40 md:mb-[4.25rem]" />
              </div>
            ))}
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-x-5 gap-y-4 md:gap-x-8 lg:grid-cols-4">
          {TRUST.map(([name, text]) => (
            <div key={name} className="border-t-[3px] border-loud pt-3">
              <dt className="font-bold">{name}</dt>
              <dd className="m-0 mt-0.5 text-[15px] leading-snug text-muted-foreground">{text}</dd>
            </div>
          ))}
        </dl>
        {failed && <p role="alert" className="mt-4 text-destructive">The passes didn't load. Reload the page to see them.</p>}
        <p className="mt-5 max-w-[80ch] text-[15px] text-muted-foreground">
          These are upper limits. Hexa applies only when a job fits you, and a new Gmail sender starts at 5 emails a day. Most jobs
          that take CVs by email are in Kerala today; in other cities, paste hiring posts that give an email. Sends you don't use carry over to your next pass.
        </p>
      </div>
    </section>
  );
}
