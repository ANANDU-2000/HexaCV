import express, { Express } from "express";
import {
  findPaymentOrderByPaymentId,
  findPaymentOrderByRazorpayOrderId,
  fulfillVerifiedPayment,
  getRazorpayWebhookSecret,
  recordFailedPayment,
  revokeRefundedOrder,
  verifyWebhookSignature,
} from "./payments/razorpay";

export function registerRazorpayWebhook(app: Express) {
  app.post(
    "/api/webhooks/razorpay",
    express.raw({ type: "application/json" }),
    async (req, res) => {
      const signature = String(req.headers["x-razorpay-signature"] || "");
      const secret = getRazorpayWebhookSecret();
      // Some hosts (Cloud Functions) parse the body first and keep rawBody.
      const rawBody: Buffer | null =
        (req as { rawBody?: Buffer }).rawBody ??
        (req.body instanceof Buffer ? req.body : null);

      // Fail closed: without the secret no event can be trusted.
      if (!secret) {
        console.error("[Razorpay Webhook] RAZORPAY_WEBHOOK_SECRET missing");
        res.status(503).send("Webhook not configured");
        return;
      }
      if (!rawBody || !verifyWebhookSignature(rawBody, signature, secret)) {
        console.error("[Razorpay Webhook] Signature verification failed");
        res.status(400).send("Invalid signature");
        return;
      }

      let event: any;
      try {
        const text = rawBody.toString("utf8");
        event = JSON.parse(text || "{}");
      } catch {
        res.status(400).send("Invalid payload");
        return;
      }

      try {
        const result = await handleRazorpayEvent(event);
        res.json({
          received: true,
          ...(result.duplicate ? { duplicate: true } : {}),
        });
      } catch (err: any) {
        console.error("[Razorpay Webhook] Handler failed:", err.message);
        res.status(500).send("Webhook processing failed");
      }
    }
  );
}

/**
 * Events arrive late, twice or out of order; each branch is safe to repeat.
 * Enable payment.captured, payment.failed and refund.processed in Razorpay.
 */
export async function handleRazorpayEvent(
  event: any
): Promise<{ duplicate: boolean }> {
  const type = event?.event || "unknown";
  console.log(`[Razorpay Webhook] Processing event: ${type}`);
  const payment = event?.payload?.payment?.entity ?? {};
  const orderId: string = payment.order_id ?? event?.payload?.order?.entity?.id ?? "";

  if (type === "payment.captured" || type === "order.paid") {
    const order = await findPaymentOrderByRazorpayOrderId(orderId);
    // Not one of ours: answering with an error would only make Razorpay retry.
    if (!order) {
      console.warn("[Razorpay Webhook] Unknown order, ignoring");
      return { duplicate: false };
    }
    if (payment.amount !== order.amountPaise || payment.currency !== order.currency) {
      console.error(`[Razorpay Webhook] Amount mismatch for order ${order.id}, not granting`);
      return { duplicate: false };
    }
    const result = await fulfillVerifiedPayment({
      razorpayOrderId: orderId,
      razorpayPaymentId: payment.id ?? null,
    });
    return { duplicate: result.duplicate };
  }

  if (type === "payment.failed") {
    await recordFailedPayment(orderId);
    return { duplicate: false };
  }

  if (type === "refund.processed") {
    const paymentId = event?.payload?.refund?.entity?.payment_id;
    const refundedOrder =
      orderId ||
      (paymentId ? (await findPaymentOrderByPaymentId(paymentId))?.razorpayOrderId : "") ||
      "";
    // The pass goes only when the event shows the whole amount came back.
    const full =
      payment.amount > 0
        ? payment.amount_refunded >= payment.amount
        : event?.payload?.refund?.entity?.amount >= ((await findPaymentOrderByRazorpayOrderId(refundedOrder))?.amountPaise ?? Infinity);
    if (!full) {
      console.warn("[Razorpay Webhook] Partial or unsized refund, pass kept");
      return { duplicate: false };
    }
    const result = await revokeRefundedOrder(refundedOrder);
    return { duplicate: result.duplicate };
  }

  console.log(`[Razorpay Webhook] Unhandled event type: ${type}`);
  return { duplicate: false };
}
