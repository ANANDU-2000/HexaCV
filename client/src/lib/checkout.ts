/**
 * Buying the Pro pass with Razorpay Checkout. Nothing unlocks until the server
 * has checked the payment's signature.
 */
import { useState } from "react";
import { useLocation } from "wouter";
import { toast } from "sonner";
import { useAuth } from "@/_core/hooks/useAuth";
import { track } from "@/lib/analytics";
import { trpc } from "@/lib/trpc";
import type { PaidTier } from "@shared/plans";

type RazorpayResponse = {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
};

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => {
      open: () => void;
      on: (event: string, handler: () => void) => void;
    };
  }
}

const SCRIPT = "https://checkout.razorpay.com/v1/checkout.js";

function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = SCRIPT;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove(); // so the next try loads it again
      reject(new Error("Couldn't load the payment window. Check your connection."));
    };
    document.body.appendChild(script);
  });
}

export function useProCheckout({ onPaid }: { onPaid?: () => void } = {}) {
  const [, navigate] = useLocation();
  const { user } = useAuth();
  const utils = trpc.useUtils();
  const create = trpc.billing.createCheckoutSession.useMutation();
  const verify = trpc.billing.verifyRazorpayPayment.useMutation();
  const [busy, setBusy] = useState(false);

  const confirm = async (response: RazorpayResponse, paise: number, currency: string) => {
    try {
      await verify.mutateAsync({
        orderId: response.razorpay_order_id,
        paymentId: response.razorpay_payment_id,
        signature: response.razorpay_signature,
      });
    } catch {
      setBusy(false);
      navigate("/billing/failed?reason=unverified");
      return;
    }
    // Only after the server has checked the payment.
    track("purchase", { transaction_id: response.razorpay_order_id, value: paise / 100, currency });
    await Promise.all([utils.billing.invalidate(), utils.credits.getBalance.invalidate()]);
    setBusy(false);
    if (onPaid) onPaid();
    else navigate("/billing/success");
  };

  const buy = async (tier: PaidTier = "pro") => {
    setBusy(true);
    try {
      const order = await create.mutateAsync({ tier });
      await loadRazorpay();
      track("begin_checkout", { value: order.amount / 100, currency: order.currency });
      let failed = false;
      const checkout = new window.Razorpay!({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: "HexaCV",
        description: `${tier === "starter" ? "Starter" : tier === "proPlus" ? "Pro Plus" : "Pro"} pass`,
        prefill: { name: user?.name ?? "", email: user?.email ?? "" },
        handler: (response: RazorpayResponse) => confirm(response, order.amount, order.currency),
        modal: {
          ondismiss: () => {
            setBusy(false);
            if (failed) navigate("/billing/failed");
            else toast.message("Payment window closed.");
          },
        },
      });
      // Razorpay lets the person retry inside the window, so wait for it to close.
      checkout.on("payment.failed", () => {
        failed = true;
      });
      checkout.open();
    } catch (error) {
      setBusy(false);
      toast.error(error instanceof Error ? error.message : "Couldn't start the payment.");
    }
  };

  return { buy, busy };
}
