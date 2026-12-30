/**
 * Razorpay payments for the Pro pass. The server sets the amount, and nothing is
 * granted until a signature made with a server-only secret checks out.
 */
import { createHmac, randomUUID, timingSafeEqual } from "crypto";
import { dropCarried, extendPass, getPlans, shrinkPass, type Pass } from "../billing/plans";
import { type PaidTier } from "../../shared/plans";
import { ENV } from "../_core/env";
import { getConfigBoolean, getConfigValue } from "../config/runtimeConfig";
import { getStore } from "../store";

export type PaymentOrderStatus = "pending" | "verified" | "failed" | "refunded";

export type PaymentOrder = {
  id: string;
  userId: string;
  tier: string;
  amountPaise: number;
  currency: string;
  /** What this order buys, fixed when it is created. */
  days: number;
  credits: number;
  /** Auto Apply emails and daily cap the order buys. Older orders have neither. */
  sends?: number;
  sendsPerDay?: number;
  razorpayOrderId: string;
  razorpayPaymentId: string | null;
  status: PaymentOrderStatus;
  /** Start of the pass this order was added to. */
  passStartedAt?: Date;
  /** Prevents concurrent admin refunds from hitting Razorpay twice. */
  refundLockUntil?: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export function getRazorpayKeyId(): string {
  return (getConfigValue("RAZORPAY_KEY_ID") || ENV.razorpayKeyId || "").trim();
}

export function getRazorpayKeySecret(): string {
  return (getConfigValue("RAZORPAY_KEY_SECRET") || ENV.razorpayKeySecret || "").trim();
}

export function getRazorpayWebhookSecret(): string {
  return (
    getConfigValue("RAZORPAY_WEBHOOK_SECRET") || ENV.razorpayWebhookSecret || ""
  ).trim();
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
  // Real money only moves once someone turns it on deliberately.
  if (keyId.startsWith("rzp_live_") && !getConfigBoolean("RAZORPAY_LIVE")) {
    throw new Error("Payments are not configured: live keys need RAZORPAY_LIVE enabled in Admin.");
  }
  return {
    keyId,
    auth: Buffer.from(`${keyId}:${keySecret}`).toString("base64"),
  };
}

export function paymentMode(): "off" | "test" | "live" {
  try {
    return requireKeys().keyId.startsWith("rzp_live_") ? "live" : "test";
  } catch {
    return "off";
  }
}

export class PlanNotForSaleError extends Error {}

/** Create a Razorpay order for one pass of the chosen tier and store it as pending. */
export async function createRazorpayOrder(params: { userId: string; tier?: PaidTier }): Promise<{
  keyId: string;
  orderId: string;
  amount: number;
  currency: string;
}> {
  const tier: PaidTier = params.tier ?? "pro";
  const plan = (await getPlans())[tier];
  if (!plan.forSale) throw new PlanNotForSaleError(`${plan.name} isn't on sale.`);
  const { keyId, auth } = requireKeys();

  const res = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: plan.pricePaise,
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
    amountPaise: plan.pricePaise,
    currency: "INR",
    days: plan.days,
    credits: plan.credits,
    sends: plan.sends,
    sendsPerDay: plan.sendsPerDay,
    razorpayOrderId: order.id,
    razorpayPaymentId: null,
    status: "pending",
    createdAt: now,
    updatedAt: now,
  };
  await getStore().set(ORDERS, row.razorpayOrderId, row);

  return { keyId, orderId: order.id, amount: plan.pricePaise, currency: "INR" };
}

/**
 * Mark an order paid and add the pass, in one transaction. A second call, or a
 * call for a refunded order, grants nothing.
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
    if (params.expectedUserId != null && order.userId !== params.expectedUserId) {
      throw new Error("Order does not belong to this user");
    }
    if (order.status === "verified" || order.status === "refunded") {
      return { duplicate: true, order };
    }
    const pass = await tx.get<Pass>("subscriptions", order.userId);

    const granted = extendPass(pass, order.userId, order, "razorpay", order.tier || "pro");
    const updated: PaymentOrder = {
      ...order,
      status: "verified",
      razorpayPaymentId: params.razorpayPaymentId || order.razorpayPaymentId,
      passStartedAt: granted.startDate,
      updatedAt: new Date(),
    };
    tx.set("subscriptions", order.userId, granted);
    tx.set(ORDERS, razorpayOrderId, updated);

    return { duplicate: false, order: updated };
  });
}

/** Mark an order refunded and take back what it added. Safe to repeat. */
export async function revokeRefundedOrder(
  razorpayOrderId: string
): Promise<{ duplicate: boolean; order: PaymentOrder | null }> {
  if (!razorpayOrderId || razorpayOrderId.includes("/")) {
    return { duplicate: false, order: null };
  }
  return getStore().transaction(async tx => {
    const order = await tx.get<PaymentOrder>(ORDERS, razorpayOrderId);
    if (!order) return { duplicate: false, order: null };
    if (order.status === "refunded") return { duplicate: true, order };
    const pass = await tx.get<Pass>("subscriptions", order.userId);

    const updated: PaymentOrder = { ...order, status: "refunded", refundLockUntil: null, updatedAt: new Date() };
    // Only an order that was paid ever added anything.
    if (order.status === "verified" && pass) {
      const earlier = order.passStartedAt && pass.startDate.getTime() > order.passStartedAt.getTime();
      tx.set("subscriptions", order.userId, earlier ? dropCarried(pass, order) : shrinkPass(pass, order));
    }
    tx.set(ORDERS, razorpayOrderId, updated);
    return { duplicate: false, order: updated };
  });
}

/** For the history list. A later successful attempt still fulfils the order. */
export async function recordFailedPayment(razorpayOrderId: string): Promise<void> {
  if (!razorpayOrderId || razorpayOrderId.includes("/")) return;
  await getStore().transaction(async tx => {
    const order = await tx.get<PaymentOrder>(ORDERS, razorpayOrderId);
    if (order?.status === "pending") {
      tx.set(ORDERS, razorpayOrderId, { ...order, status: "failed", updatedAt: new Date() });
    }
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

export async function findPaymentOrderById(id: string): Promise<PaymentOrder | null> {
  const [order] = await getStore().list<PaymentOrder>(ORDERS, {
    where: [["id", "==", id]],
    limit: 1,
  });
  return order ?? null;
}

export async function findPaymentOrderByPaymentId(
  paymentId: string
): Promise<PaymentOrder | null> {
  const [order] = await getStore().list<PaymentOrder>(ORDERS, {
    where: [["razorpayPaymentId", "==", paymentId]],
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

/** One user's payments, newest first. Checkouts that were never paid are left out. */
export async function listUserPayments(userId: string) {
  const orders = await getStore().list<PaymentOrder>(ORDERS, {
    where: [["userId", "==", userId]],
  });
  return orders
    .filter(order => order.status !== "pending")
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map(order => ({
      id: order.id,
      createdAt: order.createdAt,
      amountPaise: order.amountPaise,
      days: order.days,
      tier: order.tier || "pro",
      sends: order.sends ?? null,
      status: order.status,
      paymentId: order.razorpayPaymentId,
    }));
}

/**
 * Razorpay pays refunds out of the account balance (the payment less its fee,
 * until more money comes in), and its refusal does not always say so.
 */
async function balanceShortfall(auth: string, amountPaise: number): Promise<string | null> {
  try {
    const res = await fetch("https://api.razorpay.com/v1/balance", {
      headers: { Authorization: `Basic ${auth}` },
    });
    const { balance } = (await res.json()) as { balance?: number };
    if (typeof balance !== "number" || balance >= amountPaise) return null;
    const rupees = (paise: number) => `₹${(paise / 100).toFixed(2)}`;
    return `Your Razorpay balance (${rupees(balance)}) is less than this refund (${rupees(amountPaise)}). Add funds in Razorpay or wait for more payments, then try again.`;
  } catch {
    return null;
  }
}

/** Admin refund through the Razorpay refund API, then revoke. */
export async function adminRefundPaymentOrder(params: {
  paymentOrderId: string;
  reason: string;
  adminUserId: string;
}): Promise<{ duplicate: boolean; order: PaymentOrder }> {
  const initial = await findPaymentOrderById(params.paymentOrderId);
  if (!initial) {
    throw new Error(`Unknown payment order: ${params.paymentOrderId}`);
  }
  const locked = await getStore().transaction(async tx => {
    const current = await tx.get<PaymentOrder>(ORDERS, initial.razorpayOrderId);
    if (!current) throw new Error(`Unknown payment order: ${params.paymentOrderId}`);
    if (current.status === "refunded") return { duplicate: true as const, order: current };
    if (current.status !== "verified" || !current.razorpayPaymentId) {
      throw new Error(`Only verified orders can be refunded (status=${current.status})`);
    }
    const now = Date.now();
    if (current.refundLockUntil && current.refundLockUntil.getTime() > now) {
      throw new Error("A refund for this order is already in progress. Please wait a moment.");
    }
    const claimed: PaymentOrder = {
      ...current,
      refundLockUntil: new Date(now + 2 * 60_000),
      updatedAt: new Date(now),
    };
    tx.set(ORDERS, current.razorpayOrderId, claimed);
    return { duplicate: false as const, order: claimed };
  });
  if (locked.duplicate) {
    return locked;
  }
  const order = locked.order;

  const { auth } = requireKeys();
  try {
    const res = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(order.razorpayPaymentId!)}/refund`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${auth}`,
          "Content-Type": "application/json",
          "X-Razorpay-Idempotency": `refund_${order.id}`,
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
      const short = await balanceShortfall(auth, order.amountPaise);
      throw new Error(short ?? `Razorpay refund API ${res.status}: ${errText}`);
    }
  } catch (err) {
    await getStore().transaction(async tx => {
      const current = await tx.get<PaymentOrder>(ORDERS, order.razorpayOrderId);
      if (current && current.status !== "refunded") {
        tx.set(ORDERS, order.razorpayOrderId, { ...current, refundLockUntil: null, updatedAt: new Date() });
      }
    });
    throw err;
  }

  const revoked = await revokeRefundedOrder(order.razorpayOrderId);

  console.log(
    `[Admin] refundPayment by user=${params.adminUserId} order=${order.id} userId=${order.userId} reason=${params.reason}`
  );

  return { duplicate: revoked.duplicate, order: revoked.order ?? order };
}
