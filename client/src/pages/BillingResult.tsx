import type { ReactNode } from "react";
import { Link, useSearch } from "wouter";
import { DEFAULT_PLANS, isPaidTier } from "@shared/plans";
import { getLoginUrl } from "@/const";
import SupportEmail, { SUPPORT_EMAIL } from "@/components/SupportEmail";
import { trpc } from "@/lib/trpc";
import LegalPageShell from "@/shared/layout/LegalPageShell";

function Actions({ children }: { children: ReactNode }) {
  return <div className="mt-6 flex flex-wrap gap-3">{children}</div>;
}

const primary =
  "inline-flex min-h-12 items-center rounded-lg bg-primary px-6 font-semibold text-primary-foreground no-underline hover:bg-[var(--primary-hover)]";
const secondary =
  "inline-flex min-h-12 items-center rounded-md border border-border px-6 font-semibold text-foreground no-underline hover:bg-muted/60";

/** Shows what the server holds; reaching this address alone proves nothing. */
export function PaymentSuccess() {
  const status = trpc.billing.status.useQuery(undefined, { retry: false });
  const usage = status.data;
  const signedOut = status.error?.data?.code === "UNAUTHORIZED";
  const tierName = usage?.tier && isPaidTier(usage.tier) ? DEFAULT_PLANS[usage.tier].name : null;
  const paid = Boolean(tierName || usage?.plan === "pro");

  return (
    <LegalPageShell title={paid ? `You're on ${tierName ?? "a paid pass"}` : "Your plan"}>
      <p className="mt-4 text-muted-foreground">
        {paid && usage
          ? `${usage.remaining} AI credits are ready${usage.sends ? ` and up to ${Math.max(0, usage.sends.total - usage.sends.sent)} Auto Apply emails remain` : ""}. Your pass runs until ${new Date(usage.until).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })}.`
          : status.isLoading
            ? "Checking your account…"
            : signedOut
              ? "Log in to the account you paid with to see its plan."
            : status.isError
              ? "We couldn't read your account just now. If you paid, your pass is not affected. Try again in a moment."
              : "There's no active paid pass on this account. If you just paid, check Plan and billing in a few minutes."}
      </p>
      <Actions>
        {signedOut && <Link href={getLoginUrl("/dashboard/billing")} className={primary}>Log in</Link>}
        {status.isError && !signedOut && (
          <button type="button" className={primary} disabled={status.isFetching} onClick={() => status.refetch()}>
            {status.isFetching ? "Checking…" : "Try again"}
          </button>
        )}
        <Link href="/jobs" className={status.isError ? secondary : primary}>Find jobs</Link>
        <Link href="/dashboard/billing" className={secondary}>Plan and billing</Link>
      </Actions>
    </LegalPageShell>
  );
}

export function PaymentFailed() {
  const unverified = new URLSearchParams(useSearch()).get("reason") === "unverified";

  return (
    <LegalPageShell title={unverified ? "We couldn't confirm your payment" : "Payment didn't go through"}>
      <p className="mt-4 text-muted-foreground">
        {unverified
          ? "If money left your account, don't pay again. Your pass turns on by itself once Razorpay confirms the payment."
          : "No pass was added. If your bank shows a debit for this attempt, it is normally returned to you automatically."}
      </p>
      {unverified && (
        <p className="mt-3 text-muted-foreground">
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
