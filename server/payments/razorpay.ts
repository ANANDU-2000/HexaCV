/**
 * Razorpay primary payments — orders, signature verify, payment_orders persistence.
 * Server sets amounts; never trust client-reported price or success alone.
 */
import { createHmac, randomUUID, timingSafeEqual } from "crypto";
import { ENV } from "../_core/env";
import { appendCreditInTransaction } from "../credits";
import { getStore } from "../store";
import { newSubscription, updateSubscription } from "../subscriptionGrace";

export const RAZORPAY_PRICES_PAISE: Record<string, number> = {
  /** V6 pay-per-use: one resume build credit */
  build: 9900,
  /** Build bundles — buy N credits at a volume discount */
  build_3: 24900,
  build_5: 39900,
  build_10: 69900,
  /** Legacy subscription tiers (kept for admin/legacy routes) */
  pro: 39900,
  enterprise: 79900,
};

/** Number of build credits a verified order grants; null for legacy subscription tiers. */
export function creditCountForBuildTier(tier: string): number | null {
  switch (tier) {
    case "build":
      return 1;
    case "build_3":
      return 3;
    case "build_5":
      return 5;
    case "build_10":
      return 10;
    default:
      return null;
  }
}

export type PaymentOrderStatus =
  | "pending"
  | "verified"
  | "failed"
  | "refunded";

export type PaymentOrder = {
  id: string;
  userId: string;
  tier: string;
  amountPaise: number;
  currency: string;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  status: PaymentOrderStatus;
  createdAt: Date;
  updatedAt: Date;
};

export function getPaymentProvider(): "razorpay" {
  return "razorpay";
}

export function getRazorpayKeyId(): string {
  return (process.env.RAZORPAY_KEY_ID || ENV.razorpayKeyId || "").trim();
}

export function getRazorpayKeySecret(): string {
  return (process.env.RAZORPAY_KEY_SECRET || ENV.razorpayKeySecret || "").trim();
}

export function getRazorpayWebhookSecret(): string {
  return (
    process.env.RAZORPAY_WEBHOOK_SECRET || ENV.razorpayWebhookSecret || ""
  ).trim();
}

export function amountPaiseForTier(tier: string): number {
  const amount = RAZORPAY_PRICES_PAISE[tier];
  if (!amount) {
    throw new Error(`Unsupported billing tier: ${tier}`);
  }
  return amount;
}

export function verifyCheckoutSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
  secret?: string;
}): boolean {
  const secret = params.secret ?? getRazorpayKeySecret();
  if (!secret || !params.orderId || !params.paymentId || !params.signature) {
    return false;
  }
  const expected = createHmac("sha256", secret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest("hex");
  try {
    const a = Buffer.from(expected, "utf8");
    const b = Buffer.from(params.signature, "utf8");
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function verifyWebhookSignature(
  rawBody: string | Buffer,
  signature: string,
  secret?: string
): boolean {
  const whSecret = secret ?? getRazorpayWebhookSecret();
  if (!whSecret || !signature) return false;
  const body =
    typeof rawBody === "string" ? rawBody : rawBody.toString("utf8");
  const expected = createHmac("sha256", whSecret).update(body).digest("hex");
  try {
    const a = Buffer.from(expected, "utf8");
    const b = Buffer.from(signature, "utf8");
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

/** Orders are stored under their Razorpay order id. */
const ORDERS = "paymentOrders";

export async function findPaymentOrderByRazorpayOrderId(
  razorpayOrderId: string
): Promise<PaymentOrder | null> {
  if (!razorpayOrderId || razorpayOrderId.includes("/")) return null;
  return getStore().get<PaymentOrder>(ORDERS, razorpayOrderId);
}

function requireKeys(): { keyId: string; auth: string } {
  const keyId = getRazorpayKeyId();
  const keySecret = getRazorpayKeySecret();
  if (!keyId || !keySecret || keyId.includes("...")) {
    throw new Error("Payments are not configured");
  }
  return {
    keyId,
    auth: Buffer.from(`${keyId}:${keySecret}`).toString("base64"),
  };
}

/** Create a Razorpay order and store it as pending. */
export async function createRazorpayOrder(params: {
  userId: string;
  tier: string;
}): Promise<{
  keyId: string;
  orderId: string;
  amount: number;
  currency: string;
  tier: string;
  paymentOrderId: string;
}> {
  const tier = params.tier.toLowerCase();
  const amountPaise = amountPaiseForTier(tier);
  const { keyId, auth } = requireKeys();

  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: "INR",
      // Razorpay rejects receipts longer than 40 characters.
      receipt: `hcv_${randomUUID().replace(/-/g, "")}`,
      notes: { userId: params.userId, tier },
    }),
  });
  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Razorpay Orders API ${res.status}: ${errText}`);
  }
  const order = (await res.json()) as { id: string };
  if (!order.id) throw new Error("Razorpay order missing id");

  const now = new Date();
  const row: PaymentOrder = {
    id: randomUUID(),
    userId: params.userId,
    tier,
    amountPaise,
    currency: "INR",
    razorpayOrderId: order.id,
    razorpayPaymentId: null,
    status: "pending",
    createdAt: now,
    updatedAt: now,
  };
  await getStore().set(ORDERS, row.razorpayOrderId, row);

  return {
    keyId,
    orderId: row.razorpayOrderId,
    amount: amountPaise,
    currency: "INR",
    tier,
    paymentOrderId: row.id,
  };
}

/**
 * Mark a pending order verified and grant what it bought, in one transaction.
 * A second call, or a call for a refunded order, grants nothing.
 */
export async function fulfillVerifiedPayment(params: {
  razorpayOrderId: string;
  razorpayPaymentId?: string | null;
  expectedUserId?: string;
}): Promise<{ duplicate: boolean; order: PaymentOrder }> {
  const { razorpayOrderId } = params;
  if (!razorpayOrderId || razorpayOrderId.includes("/")) {
    throw new Error("Unknown Razorpay order");
  }

  return getStore().transaction(async tx => {
    const order = await tx.get<PaymentOrder>(ORDERS, razorpayOrderId);
    if (!order) {
      throw new Error(`Unknown Razorpay order: ${razorpayOrderId}`);
    }
    if (
      params.expectedUserId != null &&
      order.userId !== params.expectedUserId
    ) {
      throw new Error("Order does not belong to this user");
    }
    if (order.status === "verified" || order.status === "refunded") {
      return { duplicate: true, order };
    }

    const updated: PaymentOrder = {
      ...order,
      status: "verified",
      razorpayPaymentId: params.razorpayPaymentId || order.razorpayPaymentId,
      updatedAt: new Date(),
    };

    // V6: build products grant credits (bundles grant N); legacy tiers update subscription
    const creditCount = creditCountForBuildTier(order.tier);
    if (creditCount != null) {
      await appendCreditInTransaction(tx, {
        userId: order.userId,
        delta: creditCount,
        reason: "purchase",
        orderId: order.id,
        idempotencyKey: `purchase:${order.id}`,
      });
    } else {
      tx.set(
        "subscriptions",
        order.userId,
        newSubscription(order.userId, order.tier, {
          provider: "razorpay",
          referenceId: params.razorpayPaymentId || razorpayOrderId,
        })
      );
    }
    tx.set(ORDERS, razorpayOrderId, updated);

    return { duplicate: false, order: updated };
  });
}

export async function verifyAndFulfillCheckout(params: {
  userId: string;
  orderId: string;
  paymentId: string;
  signature: string;
}): Promise<{ duplicate: boolean; order: PaymentOrder }> {
  const ok = verifyCheckoutSignature({
    orderId: params.orderId,
    paymentId: params.paymentId,
    signature: params.signature,
  });
  if (!ok) throw new Error("Invalid Razorpay payment signature");

  return fulfillVerifiedPayment({
    razorpayOrderId: params.orderId,
    razorpayPaymentId: params.paymentId,
    expectedUserId: params.userId,
  });
}

export async function findPaymentOrderById(
  id: string
): Promise<PaymentOrder | null> {
  const [order] = await getStore().list<PaymentOrder>(ORDERS, {
    where: [["id", "==", id]],
    limit: 1,
  });
  return order ?? null;
}

export async function listPaymentOrders(limit = 100): Promise<PaymentOrder[]> {
  return getStore().list<PaymentOrder>(ORDERS, {
    orderBy: ["createdAt", "desc"],
    limit,
  });
}

/**
 * F5 — Admin refund through the Razorpay refund API, then mark the order
 * refunded and revoke the paid tier. Idempotent if already refunded.
 */
export async function adminRefundPaymentOrder(params: {
  paymentOrderId: string;
  reason: string;
  adminUserId: string;
}): Promise<{ duplicate: boolean; order: PaymentOrder }> {
  const order = await findPaymentOrderById(params.paymentOrderId);
  if (!order) {
    throw new Error(`Unknown payment order: ${params.paymentOrderId}`);
  }
  if (order.status === "refunded") {
    return { duplicate: true, order };
  }
  if (order.status !== "verified" || !order.razorpayPaymentId) {
    throw new Error(
      `Only verified orders can be refunded (status=${order.status})`
    );
  }

  const { auth } = requireKeys();
  const res = await fetch(
    `https://api.razorpay.com/v1/payments/${encodeURIComponent(order.razorpayPaymentId)}/refund`,
    {
      method: "POST",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: order.amountPaise,
        notes: {
          reason: params.reason.slice(0, 500),
          adminUserId: params.adminUserId,
          paymentOrderId: order.id,
        },
      }),
    }
  );
  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`Razorpay refund API ${res.status}: ${errText}`);
  }

  const updated: PaymentOrder = {
    ...order,
    status: "refunded",
    updatedAt: new Date(),
  };
  await getStore().set(ORDERS, order.razorpayOrderId, updated);

  await updateSubscription(order.userId, "free", {
    provider: "razorpay",
    referenceId: `refund_${order.id}`,
  });

  console.log(
    `[Admin] refundPayment by user=${params.adminUserId} order=${order.id} userId=${order.userId} reason=${params.reason}`
  );

  return { duplicate: false, order: updated };
}
