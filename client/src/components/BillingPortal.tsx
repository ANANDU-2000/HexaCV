import { useState } from "react";
import { Link } from "wouter";
import { DEFAULT_PLANS, isPaidTier, offersFrom, rupees, type PaidTier } from "@shared/plans";
import { useProCheckout } from "@/lib/checkout";
import { trpc } from "@/lib/trpc";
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

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
      <h1 className="font-display text-2xl font-semibold text-foreground">Plan and billing</h1>

      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="font-display text-lg font-semibold text-foreground">
          {!usage ? "Your plan" : current}
        </h2>
        {status.isError ? (
          <p className="mt-1 text-sm text-muted-foreground">Couldn't load your plan. Refresh to try again.</p>
        ) : usage ? (
          <>
            <p className="mt-1 text-sm text-foreground">
              {usage.remaining} {usage.remaining === 1 ? "credit" : "credits"} left
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              {isPro
                ? `${usage.used} of ${usage.limit} used. Your pass ends on ${day(usage.until)}.`
                : `${Math.min(usage.used, usage.limit)} of ${usage.limit} free credits used this month. They reset on ${day(usage.until)}.`}
              {usage.extra > 0 ? ` Includes ${usage.extra} extra on your account.` : ""}
            </p>
            {usage.sends ? (
              <p className="mt-1 text-sm text-foreground">
                Auto Apply: {usage.sends.sent} of {usage.sends.total} emails sent, up to {usage.sends.perDay} a day.
              </p>
            ) : null}
          </>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">Loading…</p>
        )}
      </section>

      <section className="rounded-2xl border border-accent-warm bg-card p-5">
        <h2 className="font-display text-lg font-semibold text-foreground">Buy a pass</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Paid once, never renews by itself.
          {offers.some(offer => offer.hasSends)
            ? " An Auto Apply send is used only when Gmail accepts the email, and sends you don't use carry over to your next pass."
            : " One credit tailors one application, builds one resume or runs one AI check."}
        </p>
        <fieldset className="mt-4 grid gap-2">
          <legend className="sr-only">Choose a pass</legend>
          {offers.map(plan => {
            const option = plan.tier;
            return (
              <label
                key={option}
                className={`flex min-h-14 cursor-pointer items-start gap-3 rounded-xl border p-3 text-sm ${
                  chosen?.tier === option ? "border-primary bg-muted/50" : "border-border"
                }`}
              >
                <input
                  type="radio"
                  name="tier"
                  className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
                  checked={chosen?.tier === option}
                  onChange={() => setTier(option)}
                />
                <span className="flex-1">
                  <span className="font-semibold text-foreground">
                    {plan.name} · {rupees(plan.pricePaise)} for {plan.days} days
                  </span>
                  <span className="block text-muted-foreground">
                    {plan.hasSends ? `Up to ${plan.sends} Auto Apply emails, ${plan.sendsPerDay} a day · ` : ""}
                    {plan.credits} credits
                  </span>
                </span>
              </label>
            );
          })}
        </fieldset>
        <label className="mt-4 flex min-h-11 items-start gap-3 text-sm text-muted-foreground">
          <input
            type="checkbox"
            className="mt-0.5 h-5 w-5 shrink-0 accent-primary"
            checked={agreed}
            onChange={event => setAgreed(event.target.checked)}
          />
          <span>
            I agree to the{" "}
            <Link href="/terms" className="text-primary underline">Terms</Link> and{" "}
            <Link href="/refund" className="text-primary underline">Refund Policy</Link>.
          </span>
        </label>
        <Button
          className="mt-3 min-h-12 w-full rounded-[18px] bg-accent-warm text-base font-semibold text-white hover:bg-accent-warm/90"
          disabled={!agreed || busy || !usage || off || !chosen}
          onClick={() => chosen && void buy(chosen.tier)}
        >
          {busy ? "Opening payment…" : chosen ? `Get ${chosen.name} — ${rupees(chosen.pricePaise)}` : "No pass on sale"}
        </Button>
        <p className="mt-2 text-xs text-muted-foreground">
          {off
            ? "Payments aren't switched on yet."
            : usage?.mode === "test"
              ? "Test mode: no real money is taken."
              : "UPI, cards and net banking through Razorpay. HexaCV never sees your card details."}
        </p>
      </section>

      <section className="rounded-2xl border border-border bg-card p-5">
        <h2 className="font-display text-lg font-semibold text-foreground">Payments</h2>
        {history.data?.length ? (
          <ul className="mt-2 divide-y divide-border">
            {history.data.map(payment => (
              <li key={payment.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                <div className="min-w-0">
                  <p className="text-foreground">
                    {nameOf(payment.tier ?? "pro")} pass, {payment.days} days
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    {day(payment.createdAt)}
                    {payment.paymentId ? ` · ${payment.paymentId}` : ""}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-foreground">{rupees(payment.amountPaise)}</p>
                  <p className="text-xs text-muted-foreground">{STATUS[payment.status]}</p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">
            {history.isError ? "Couldn't load your payments." : history.data ? "No payments yet." : "Loading…"}
          </p>
        )}
      </section>
    </div>
  );
}
