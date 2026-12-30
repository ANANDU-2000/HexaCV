import { useEffect } from "react";
import { Link } from "wouter";
import { CheckCircle2, Lock } from "lucide-react";
import { DEFAULT_PLANS, offersFrom, rupees, type PaidTier } from "@shared/plans";
import { trpc } from "@/lib/trpc";
import SiteHeader from "@/shared/layout/SiteHeader";
import SiteFooter from "@/shared/layout/SiteFooter";

const INCLUDED = [
  "Search jobs in India and see which of your skills match",
  "Save jobs and track every application",
  "Resume builder with PDF and Word export",
];

function Features({ items }: { items: string[] }) {
  return (
    <ul className="mt-5 space-y-2.5">
      {items.map(item => (
        <li key={item} className="flex items-start gap-2.5 text-sm text-foreground">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[color:var(--success)]" strokeWidth={1.75} />
          {item}
        </li>
      ))}
    </ul>
  );
}

const PAID: Array<{ tier: PaidTier; note: string }> = [
  { tier: "starter", note: "Try Auto Apply for a week" },
  { tier: "pro", note: "For an active month of applying" },
  { tier: "proPlus", note: "More sends a day for a wider search" },
  { tier: "sprint90", note: "Three full months for a focused job hunt" },
];

export default function Pricing() {
  const plans = trpc.billing.plans.useQuery(undefined, { placeholderData: DEFAULT_PLANS });
  const free = plans.data?.free ?? DEFAULT_PLANS.free;
  // Until the server answers (and in the prerendered page), offer nothing it may not sell.
  const offers = plans.isPlaceholderData ? [] : offersFrom(plans.data);
  const paid = PAID.flatMap(({ tier, note }) => {
    const plan = offers.find(offer => offer.tier === tier);
    return plan ? [{ tier, note, plan }] : [];
  });
  useEffect(() => {
    document.title = "Pricing | HexaCV";
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground">
      <SiteHeader variant="scroll-blur" />

      <main id="main" className="mx-auto w-full flex-1 px-4 pb-16 pt-12 sm:px-8" style={{ maxWidth: 1240 }}>
        <div className="text-center">
          <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Free to start. Pay once when you want HexaCV to apply for you.
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-base text-muted-foreground">
            A pass is paid once and never renews by itself.
            {offers.some(offer => offer.hasSends)
              ? " Auto Apply sends from your own Gmail, and a send is used only when Gmail accepts the email: tests, failures and duplicates use none. Sends you don't use, because no suitable jobs turned up, carry over to your next pass."
              : " One credit tailors one application, builds one resume or runs one AI check."}
          </p>
        </div>

        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <section aria-label="Free plan" className="flex flex-col rounded-2xl border border-border bg-card p-5">
            <h2 className="font-display text-xl font-semibold">Free</h2>
            <p className="mt-2 font-display text-3xl font-semibold">₹0</p>
            <Features items={[`${free.creditsPerMonth} credits every month`, ...INCLUDED]} />
            <div className="mt-auto pt-6">
              <Link
                href="/register"
                className="flex min-h-12 items-center justify-center rounded-full border border-border px-3 text-center text-sm font-semibold text-foreground no-underline hover:bg-muted/60"
              >
                Create a free account
              </Link>
            </div>
          </section>

          {paid.map(({ tier, note, plan }) => {
            return (
              <section
                key={tier}
                aria-label={`${plan.name} pass`}
                className={`flex flex-col rounded-2xl border bg-card p-5 ${tier === "pro" ? "border-accent-warm ring-1 ring-accent-warm/20" : "border-border"}`}
              >
                <h2 className="font-display text-xl font-semibold">{plan.name}</h2>
                <p className="mt-2">
                  <span className="font-display text-3xl font-semibold">{rupees(plan.pricePaise)}</span>
                  <span className="ml-1.5 text-sm text-muted-foreground">for {plan.days} days</span>
                </p>
                <p className="mt-1 text-sm text-muted-foreground">{note}</p>
                <Features
                  items={[
                    ...(plan.hasSends ? [`Up to ${plan.sends} Auto Apply emails, ${plan.sendsPerDay} a day at most`] : []),
                    "A tailored CV and email for each job",
                    `${plan.credits} credits for tailoring by hand`,
                    "Everything in Free",
                  ]}
                />
                <div className="mt-auto pt-6">
                  <Link
                    href={`/dashboard/billing?tier=${tier}`}
                    className={`flex min-h-12 items-center justify-center rounded-full px-3 text-center text-sm font-semibold no-underline ${
                      tier === "pro"
                        ? "bg-accent-warm text-white hover:bg-accent-warm/90"
                        : "border border-border text-foreground hover:bg-muted/60"
                    }`}
                  >
                    Get {plan.name}
                  </Link>
                </div>
              </section>
            );
          })}
        </div>

        <p className="mt-6 flex items-center justify-center gap-2 text-xs text-muted-foreground">
          <Lock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
          UPI, cards and net banking through Razorpay.
        </p>
        <p className="mt-4 text-center text-xs text-muted-foreground">
          {offers.some(offer => offer.hasSends)
            ? "Send numbers are upper limits, not a promise: HexaCV emails only jobs you're eligible for that ask for applications by email. "
            : ""}
          A pass does not guarantee interviews or a job. By buying you agree to our{" "}
          <Link href="/terms" className="text-primary underline">Terms</Link>,{" "}
          <Link href="/privacy" className="text-primary underline">Privacy Policy</Link> and{" "}
          <Link href="/refund" className="text-primary underline">Refund Policy</Link>.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
