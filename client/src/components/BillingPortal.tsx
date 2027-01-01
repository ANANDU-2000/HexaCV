import { useState } from "react";
import { Link } from "wouter";
import { advertisedPerDay, DEFAULT_PLANS, isPaidTier, offersFrom, rupees, type PaidTier } from "@shared/plans";
import { useProCheckout } from "@/lib/checkout";
import { trpc } from "@/lib/trpc";
import { bar } from "@/components/career/Page";
import { PageHead, Section } from "@/shared/layout/AppPage";
import { Skeleton } from "@/shared/ui/skeleton";
import { Button } from "@/shared/ui/button";

const STATUS = { verified: "Paid", refunded: "Refunded", failed: "Failed", pending: "Pending" };

const day = (date: Date | string) =>
  new Date(date).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export default function BillingPortal() {
  const status = trpc.billing.status.useQuery();
  const plans = trpc.billing.plans.useQuery(undefined, { placeholderData: DEFAULT_PLANS });
  const history = trpc.billing.history.useQuery();
  const { buy, busy } = useProCheckout();
  const [agreed, setAgreed] = useState(false);
  const offers = plans.isPlaceholderData ? [] : offersFrom(plans.data);
  const asked = new URLSearchParams(window.location.search).get("tier");
  const [tier, setTier] = useState<PaidTier>(isPaidTier(asked) ? asked : "pro");
  const chosen = offers.find(offer => offer.tier === tier) ?? offers[0];
  const nameOf = (value: string) =>
    offers.find(offer => offer.tier === value)?.name ?? (isPaidTier(value) ? DEFAULT_PLANS[value].name : "Pro");

  const usage = status.data;
  const isPro = usage?.plan === "pro";
  const off = usage?.mode === "off";
  const current = usage?.tier && usage.tier !== "free" ? nameOf(usage.tier) : isPro ? "Pro" : "Free";

  const limit = usage ? Math.max(usage.limit, 1) : 1;

  return (
    <>
      <PageHead title="Plan and billing" intro="What you have left, and passes you can add. Nothing renews by itself." />

      <div className="mt-8">
        <Section title="Your plan" note={usage ? current : undefined}>
          {status.isError ? (
            <div role="alert">
              <p>Couldn't load your plan.</p>
              <Button variant="outline" className="mt-3 h-11" onClick={() => status.refetch()}>
                Try again
              </Button>
            </div>
          ) : usage ? (
            <div className="max-w-xl">
              <p className="text-3xl font-semibold tracking-tight">
                {usage.remaining} {usage.remaining === 1 ? "credit" : "credits"} left
              </p>
              <progress className={`mt-4 ${bar}`} max={limit} value={Math.min(usage.used, limit)} aria-label="Credits used" />
              <p className="mt-3 text-sm text-muted-foreground">
                {isPro
                  ? `${usage.used} of ${usage.limit} used. Your pass ends on ${day(usage.until)}.`
                  : `${Math.min(usage.used, usage.limit)} of ${usage.limit} free credits used this month. They reset on ${day(usage.until)}.`}
                {usage.extra > 0 ? ` Includes ${usage.extra} extra on your account.` : ""}
              </p>
              {usage.sends ? (
                <p className="mt-1 text-sm">
                  Auto Apply: {usage.sends.sent} of {usage.sends.total} applications sent, up to {advertisedPerDay(usage.sends.perDay)} a day.
                </p>
              ) : null}
            </div>
          ) : (
            <Skeleton className="h-24 max-w-xl" />
          )}
        </Section>

        <Section
          title="Buy a pass"
          note={
            offers.some(offer => offer.hasSends)
              ? "Paid once. An Auto Apply send is used only when Gmail accepts the email, and sends you don't use carry over to your next pass."
              : "Paid once. One credit tailors one application, builds one resume or runs one AI check."
          }
        >
          <div className="max-w-xl">
            <fieldset className="space-y-3">
              <legend className="sr-only">Choose a pass</legend>
              {offers.map(plan => (
                <label
                  key={plan.tier}
                  className={`flex min-h-16 cursor-pointer items-start gap-3 rounded-xl border p-4 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring ${
                    chosen?.tier === plan.tier ? "border-primary bg-primary-soft" : "border-border hover:bg-muted"
                  }`}
                >
                  <input type="radio" name="tier" className="mt-0.5 size-5 shrink-0 accent-primary" checked={chosen?.tier === plan.tier} onChange={() => setTier(plan.tier)} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap justify-between gap-x-4 font-semibold">
                      <span>{plan.name}</span>
                      <span>
                        {rupees(plan.pricePaise)} for {plan.days} days
                      </span>
                    </span>
                    <span className="mt-0.5 block text-sm text-muted-foreground">
                      {plan.hasSends ? `Up to ${advertisedPerDay(plan.sendsPerDay)} applications a day, ${plan.sends} sent by Hexa in all, and ` : ""}
                      {plan.credits} credits
                    </span>
                  </span>
                </label>
              ))}
            </fieldset>
            <label className="mt-4 flex min-h-11 items-center gap-3 text-sm">
              <input type="checkbox" className="size-5 shrink-0 accent-primary" checked={agreed} onChange={event => setAgreed(event.target.checked)} />
              <span>
                I agree to the{" "}
                <Link href="/terms" className="text-primary underline">
                  Terms
                </Link>{" "}
                and{" "}
                <Link href="/refund" className="text-primary underline">
                  Refund Policy
                </Link>
                .
              </span>
            </label>
            <Button className="mt-3 h-12 w-full sm:w-auto" disabled={!agreed || busy || !usage || off || !chosen} onClick={() => chosen && void buy(chosen.tier)}>
              {busy ? "Opening payment…" : chosen ? `Get ${chosen.name} for ${rupees(chosen.pricePaise)}` : "No pass on sale"}
            </Button>
            <p className="mt-2 text-sm text-muted-foreground">
              {off
                ? "Payments aren't switched on yet."
                : usage?.mode === "test"
                  ? "Test mode: no real money is taken."
                  : "UPI, cards and net banking through Razorpay. HexaCV never sees your card details."}
            </p>
          </div>
        </Section>

        <Section title="Payments">
          {history.data?.length ? (
            <ul className="divide-y divide-border border-y border-border">
              {history.data.map(payment => (
                <li key={payment.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 py-3">
                  <p className="font-medium">
                    {nameOf(payment.tier ?? "pro")} pass, {payment.days} days
                  </p>
                  <p className="text-right font-medium tabular-nums">{rupees(payment.amountPaise)}</p>
                  <p className="break-all text-sm text-muted-foreground">
                    {day(payment.createdAt)}
                    {payment.paymentId ? `, reference ${payment.paymentId}` : ""}
                  </p>
                  <p className="text-right text-sm text-muted-foreground">{STATUS[payment.status]}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-muted-foreground">
              {history.isError ? "Couldn't load your payments. Refresh to try again." : history.data ? "No payments yet. Passes you buy will be listed here." : "Loading…"}
            </p>
          )}
        </Section>
      </div>
    </>
  );
}
