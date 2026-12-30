import type { ReactNode } from "react";
import { Link, useSearch } from "wouter";
import SupportEmail, { SUPPORT_EMAIL } from "@/components/SupportEmail";
import { trpc } from "@/lib/trpc";
import { buttonVariants } from "@/shared/ui/button";
import LegalPageShell from "@/shared/layout/LegalPageShell";

function Actions({ children }: { children: ReactNode }) {
  return <div className="mt-8 flex flex-col gap-3 sm:flex-row">{children}</div>;
}

const primary = buttonVariants({ size: "lg", className: "no-underline" });
const secondary = buttonVariants({ variant: "outline", size: "lg", className: "text-foreground no-underline" });

/** Shows what the server holds; reaching this address alone proves nothing. */
export function PaymentSuccess() {
  const status = trpc.billing.status.useQuery(undefined, { retry: false });
  const usage = status.data;
  const paid = usage?.plan === "pro";

  return (
    <LegalPageShell title={paid ? "You're on Pro" : "Your plan"}>
      <p className="type-lead mt-5 max-w-[34rem]">
        {paid
          ? `${usage.remaining} credits are ready. Your pass runs until ${new Date(usage.until).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}.`
          : status.isLoading
            ? "Checking your account…"
            : "There's no active Pro pass on this account. If you just paid, check Plan and billing in a few minutes."}
      </p>
      <Actions>
        <Link href="/jobs" className={primary}>Find jobs</Link>
        <Link href="/dashboard/billing" className={secondary}>Plan and billing</Link>
      </Actions>
    </LegalPageShell>
  );
}

export function PaymentFailed() {
  const unverified = new URLSearchParams(useSearch()).get("reason") === "unverified";

  return (
    <LegalPageShell title={unverified ? "We couldn't confirm your payment" : "Payment didn't go through"}>
      <p className="type-lead mt-5 max-w-[34rem]">
        {unverified
          ? "If money left your account, don't pay again. Your pass turns on by itself once Razorpay confirms the payment."
          : "No Pro pass was added. If your bank shows a debit for this attempt, it is normally returned to you automatically."}
      </p>
      {unverified && (
        <p className="mt-3 max-w-[34rem] text-muted-foreground">
          If it hasn't after an hour, write to <SupportEmail /> with the payment reference from your bank.
        </p>
      )}
      <Actions>
        <Link href="/dashboard/billing" className={primary}>
          {unverified ? "Check billing" : "Try again"}
        </Link>
        {SUPPORT_EMAIL && <a href={`mailto:${SUPPORT_EMAIL}`} className={secondary}>Email support</a>}
      </Actions>
    </LegalPageShell>
  );
}
