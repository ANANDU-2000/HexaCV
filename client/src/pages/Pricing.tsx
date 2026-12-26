import { useEffect } from "react";
import { Link } from "wouter";
import { CheckCircle2, Lock } from "lucide-react";
import { DEFAULT_PLANS, rupees } from "@shared/plans";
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

export default function Pricing() {
  const plans = trpc.billing.plans.useQuery(undefined, { placeholderData: DEFAULT_PLANS });
  const { free, pro } = plans.data ?? DEFAULT_PLANS;
  useEffect(() => {
    document.title = "Pricing | HexaCV";
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-background font-sans text-foreground">
      <SiteHeader variant="scroll-blur" />

      <main id="main" className="mx-auto w-full flex-1 px-4 pb-16 pt-12 sm:px-8" style={{ maxWidth: 880 }}>
        <div className="text-center">
          <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Free to start. {rupees(pro.pricePaise)} when you're applying hard.
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-base text-muted-foreground">
            The Pro pass is paid once, lasts {pro.days} days and never renews by itself. One credit
            tailors one application, builds one resume, writes one learning plan, gives one interview practice set or
            covers 10 assistant messages.
          </p>
        </div>

        <div className="mt-10 grid gap-4 md:grid-cols-2">
          <section aria-label="Free plan" className="flex flex-col rounded-2xl border border-border bg-card p-6">
            <h2 className="font-display text-xl font-semibold">Free</h2>
            <p className="mt-2 font-display text-4xl font-semibold">₹0</p>
            <Features items={[`${free.creditsPerMonth} credits every month`, ...INCLUDED]} />
            <div className="mt-auto pt-6">
              <Link
                href="/register"
                className="flex min-h-12 items-center justify-center rounded-[18px] border border-border font-semibold text-foreground no-underline hover:bg-muted/60"
              >
                Create a free account
              </Link>
            </div>
          </section>

          <section aria-label="Pro pass" className="flex flex-col rounded-2xl border border-accent-warm bg-card p-6">
            <h2 className="font-display text-xl font-semibold">Pro pass</h2>
            <p className="mt-2">
              <span className="font-display text-4xl font-semibold">{rupees(pro.pricePaise)}</span>
              <span className="ml-1.5 text-sm text-muted-foreground">for {pro.days} days</span>
            </p>
            <Features
              items={[
                `${pro.credits} credits for the ${pro.days} days`,
                "Everything in Free",
                "A credit is returned if a draft fails",
              ]}
            />
            <Link
              href="/dashboard/billing"
              className="mb-3 mt-6 inline-flex min-h-12 items-center justify-center rounded-[18px] bg-accent-warm font-semibold text-white no-underline hover:bg-accent-warm/90"
            >
              Get Pro
            </Link>
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <Lock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
              UPI, cards and net banking through Razorpay.
            </p>
          </section>
        </div>

        <p className="mt-8 text-center text-xs text-muted-foreground">
          By buying you agree to our{" "}
          <Link href="/terms" className="text-primary underline">Terms</Link>,{" "}
          <Link href="/privacy" className="text-primary underline">Privacy Policy</Link> and{" "}
          <Link href="/refund" className="text-primary underline">Refund Policy</Link>. A pass does
          not guarantee interviews or a job.
        </p>
      </main>
      <SiteFooter />
    </div>
  );
}
