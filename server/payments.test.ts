/** The Pro pass is granted only for a correctly signed payment, only once, and only while paid for. */
import { createHmac } from "crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getPass, getPassView } from "./billing/plans";
import { DEFAULT_PLANS } from "@shared/plans";
import {
  appendCredit,
  claimBuild,
  consumeBuildCredit,
  createBuild,
  getUsage,
  releaseBuildCredit,
  updateBuildStage,
} from "./credits";
import {
  adminRefundPaymentOrder,
  createRazorpayOrder,
  findPaymentOrderByRazorpayOrderId,
  listUserPayments,
  paymentMode,
  verifyAndFulfillCheckout,
} from "./payments/razorpay";
import { registerRazorpayWebhook } from "./razorpayWebhook";
import { getStore, resetStoreForTests } from "./store";

const KEY_SECRET = "test_key_secret";
const WEBHOOK_SECRET = "test_webhook_secret";
const DAY = 24 * 60 * 60 * 1000;

function setKeys() {
  process.env.RAZORPAY_KEY_ID = "rzp_test_unit";
  process.env.RAZORPAY_KEY_SECRET = KEY_SECRET;
  process.env.RAZORPAY_WEBHOOK_SECRET = WEBHOOK_SECRET;
}

function clearKeys() {
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
  delete process.env.RAZORPAY_WEBHOOK_SECRET;
  delete process.env.RAZORPAY_LIVE;
}

const hmac = (secret: string, text: string) =>
  createHmac("sha256", secret).update(text).digest("hex");

/** Create an order with Razorpay's API stubbed out. */
async function order(orderId = "order_1", userId = "u1") {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ id: orderId }))));
  const created = await createRazorpayOrder({ userId });
  vi.unstubAllGlobals();
  return created;
}

const pay = (orderId: string, paymentId = `pay_${orderId}`, userId = "u1") =>
  verifyAndFulfillCheckout({
    userId,
    orderId,
    paymentId,
    signature: hmac(KEY_SECRET, `${orderId}|${paymentId}`),
  });

async function webhook(event: string, payment: object, secret = WEBHOOK_SECRET) {
  const app = express();
  registerRazorpayWebhook(app);
  const server = createServer(app);
  await new Promise<void>(done => server.listen(0, "127.0.0.1", done));
  const { port } = server.address() as AddressInfo;
  const body = JSON.stringify({ event, payload: { payment: { entity: payment } } });
  const res = await fetch(`http://127.0.0.1:${port}/api/webhooks/razorpay`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-razorpay-signature": hmac(secret, body) },
    body,
  });
  server.close();
  return res.status;
}

const payment = (orderId: string, extra: object = {}) => ({
  id: `pay_${orderId}`,
  order_id: orderId,
  amount: DEFAULT_PLANS.pro.pricePaise,
  currency: "INR",
  ...extra,
});

const daysLeft = async () => {
  const { endDate } = await getPassView("u1");
  return endDate ? Math.round((endDate.getTime() - Date.now()) / DAY) : 0;
};

const moveClock = (days: number) => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(Date.now() + days * DAY);
};

beforeEach(() => {
  resetStoreForTests();
  clearKeys();
});
afterEach(() => {
  vi.useRealTimers();
});
afterAll(clearKeys);

describe("Razorpay fails closed", () => {
  it("creates no order when keys are missing", async () => {
    await expect(createRazorpayOrder({ userId: "u1" })).rejects.toThrow("not configured");
    expect(paymentMode()).toBe("off");
  });

  it("refuses live keys unless they are switched on", async () => {
    setKeys();
    process.env.RAZORPAY_KEY_ID = "rzp_live_unit";
    await expect(createRazorpayOrder({ userId: "u1" })).rejects.toThrow("RAZORPAY_LIVE");
    expect(paymentMode()).toBe("off");
    process.env.RAZORPAY_LIVE = "true";
    expect(paymentMode()).toBe("live");
  });

  it("rejects a forged signature and grants nothing", async () => {
    setKeys();
    const { orderId } = await order();
    await expect(
      verifyAndFulfillCheckout({ userId: "u1", orderId, paymentId: "pay_1", signature: "sandbox" })
    ).rejects.toThrow("Invalid Razorpay payment signature");
    expect(await getPassView("u1")).toMatchObject({ tier: "free" });
  });

  it("refuses another user's order", async () => {
    setKeys();
    const { orderId } = await order();
    await expect(pay(orderId, "pay_1", "u2")).rejects.toThrow("does not belong");
    expect(await getPassView("u2")).toMatchObject({ tier: "free" });
  });

  it("rejects webhooks without a secret or with a bad signature", async () => {
    expect(await webhook("payment.captured", payment("order_1"))).toBe(503);
    setKeys();
    const { orderId } = await order();
    expect(await webhook("payment.captured", payment(orderId), "wrong")).toBe(400);
    expect(await getPassView("u1")).toMatchObject({ tier: "free" });
  });
});

describe("buying the Pro pass", () => {
  beforeEach(setKeys);

  it("charges the server's price, which config can change", async () => {
    expect((await order()).amount).toBe(DEFAULT_PLANS.pro.pricePaise);
    await getStore().set("config", "plans", { pro: { pricePaise: 19900, days: 7, credits: 10 } });
    expect((await order("order_2")).amount).toBe(19900);
    await pay("order_2");
    expect(await daysLeft()).toBe(7);
    expect((await getUsage("u1")).remaining).toBe(10);
  });

  it("grants once when the browser and the webhook both report it", async () => {
    const { orderId } = await order();
    const [first, second] = await Promise.all([pay(orderId), pay(orderId)]);
    expect([first.duplicate, second.duplicate].sort()).toEqual([false, true]);
    expect(await webhook("payment.captured", payment(orderId))).toBe(200);
    expect(await daysLeft()).toBe(30);
    expect((await getUsage("u1")).remaining).toBe(60);
  });

  it("grants from a late webhook when the browser never came back", async () => {
    const { orderId } = await order();
    expect(await webhook("order.paid", payment(orderId))).toBe(200);
    expect(await daysLeft()).toBe(30);
    expect((await pay(orderId)).duplicate).toBe(true);
    expect(await daysLeft()).toBe(30);
  });

  it("grants nothing for a short payment or an order it doesn't know", async () => {
    const { orderId } = await order();
    expect(await webhook("payment.captured", payment(orderId, { amount: 100 }))).toBe(200);
    expect(await webhook("payment.captured", payment("order_unknown"))).toBe(200);
    expect(await getPassView("u1")).toMatchObject({ tier: "free" });
  });

  it("keeps a running pass when a second payment fails", async () => {
    await order();
    await pay("order_1");
    await order("order_2");
    expect(await webhook("payment.failed", payment("order_2"))).toBe(200);
    expect(await daysLeft()).toBe(30);
    expect((await listUserPayments("u1")).map(p => p.status).sort()).toEqual(["failed", "verified"]);
    // Retrying the same order can still succeed, and adds to the running pass.
    await pay("order_2");
    expect(await daysLeft()).toBe(60);
    expect((await getUsage("u1")).remaining).toBe(120);
  });

  it("gives nothing and lists nothing for a checkout that was closed", async () => {
    await order();
    expect(await getPassView("u1")).toMatchObject({ tier: "free" });
    expect(await listUserPayments("u1")).toEqual([]);
  });

  it("ends when its days run out", async () => {
    await order();
    await pay("order_1");
    moveClock(31);
    expect(await getPassView("u1")).toMatchObject({ tier: "free" });
    expect(await getUsage("u1")).toMatchObject({ plan: "free", remaining: 2 });
  });
});

describe("refunds", () => {
  beforeEach(async () => {
    setKeys();
    await order();
    await pay("order_1");
  });

  it("takes back one pass, once, for a refund made in Razorpay", async () => {
    await order("order_2");
    await pay("order_2");
    const refunded = payment("order_2", { amount_refunded: DEFAULT_PLANS.pro.pricePaise });
    expect(await webhook("refund.processed", refunded)).toBe(200);
    expect(await webhook("refund.processed", refunded)).toBe(200);
    expect(await daysLeft()).toBe(30);
    expect((await getUsage("u1")).remaining).toBe(60);
    // A late capture event must not bring it back.
    await webhook("payment.captured", payment("order_2"));
    expect(await daysLeft()).toBe(30);
  });

  it("keeps the pass after a partial refund", async () => {
    await webhook("refund.processed", payment("order_1", { amount_refunded: 100 }));
    expect(await daysLeft()).toBe(30);
  });

  it("says the Razorpay balance is too small and keeps the pass", async () => {
    const stored = await findPaymentOrderByRazorpayOrderId("order_1");
    vi.stubGlobal("fetch", vi.fn(async (url: string) =>
      url.endsWith("/balance")
        ? new Response(JSON.stringify({ balance: 29194 }))
        : new Response("invalid request sent", { status: 400 })
    ));
    const input = { paymentOrderId: stored!.id, reason: "test", adminUserId: "a1" };
    await expect(adminRefundPaymentOrder(input)).rejects.toThrow("₹291.94");
    vi.unstubAllGlobals();
    expect(await daysLeft()).toBe(30);
  });

  it("ends the pass from the admin refund", async () => {
    const stored = await findPaymentOrderByRazorpayOrderId("order_1");
    vi.stubGlobal("fetch", vi.fn(async () => new Response("{}")));
    const input = { paymentOrderId: stored!.id, reason: "test", adminUserId: "a1" };
    expect((await adminRefundPaymentOrder(input)).duplicate).toBe(false);
    expect((await adminRefundPaymentOrder(input)).duplicate).toBe(true);
    vi.unstubAllGlobals();
    expect(await getPassView("u1")).toMatchObject({ tier: "free" });
  });

  it("blocks concurrent admin refunds and releases the lock on API failure", async () => {
    const stored = await findPaymentOrderByRazorpayOrderId("order_1");
    const fetchSpy = vi.fn(async (url: string) => {
      if (url.endsWith("/refund")) {
        await new Promise(r => setTimeout(r, 30));
        return new Response("gateway error", { status: 500 });
      }
      return new Response(JSON.stringify({ balance: 100_000 }));
    });
    vi.stubGlobal("fetch", fetchSpy);
    const input = { paymentOrderId: stored!.id, reason: "test", adminUserId: "a1" };
    const [first, second] = await Promise.allSettled([
      adminRefundPaymentOrder(input),
      adminRefundPaymentOrder(input),
    ]);
    vi.unstubAllGlobals();
    const refundCalls = fetchSpy.mock.calls.filter(([url]) => String(url).endsWith("/refund"));
    expect(refundCalls).toHaveLength(1);
    const reasons = [first, second].map(r => (r.status === "rejected" ? String(r.reason?.message ?? r.reason) : ""));
    expect(reasons.some(m => m.includes("already in progress"))).toBe(true);
    // Lock cleared after failure so a retry can proceed.
    const refreshed = await findPaymentOrderByRazorpayOrderId("order_1");
    expect(refreshed?.refundLockUntil).toBeNull();
  });
});

describe("credits", () => {
  it("gives a free account 2 a month and resets the next month", async () => {
    expect((await consumeBuildCredit("u1", "a")).balance).toBe(1);
    expect((await consumeBuildCredit("u1", "b")).balance).toBe(0);
    expect((await consumeBuildCredit("u1", "c")).ok).toBe(false);
    moveClock(32);
    expect((await getUsage("u1")).remaining).toBe(2);
  });

  it("spends the allowance before extra credits, and returns each to its source", async () => {
    await getStore().set("config", "plans", { free: { creditsPerMonth: 1 } });
    await appendCredit({ userId: "u1", delta: 1, reason: "admin_grant", idempotencyKey: "g" });
    await consumeBuildCredit("u1", "a");
    await consumeBuildCredit("u1", "b");
    expect(await getUsage("u1")).toMatchObject({ used: 1, extra: 0, remaining: 0 });
    await releaseBuildCredit("u1", "b");
    expect(await getUsage("u1")).toMatchObject({ used: 1, extra: 1 });
    await releaseBuildCredit("u1", "a");
    await releaseBuildCredit("u1", "a");
    expect(await getUsage("u1")).toMatchObject({ used: 0, extra: 1, remaining: 2 });
  });

  it("counts against a Pro pass and charges a retried build once", async () => {
    setKeys();
    await order();
    await pay("order_1");
    await consumeBuildCredit("u1", "a");
    await consumeBuildCredit("u1", "a");
    expect(await getUsage("u1")).toMatchObject({ plan: "pro", used: 1, remaining: 59 });
    await releaseBuildCredit("u1", "a");
    expect((await getUsage("u1")).remaining).toBe(60);
  });

  it("prevents concurrent claims on the same build until it finishes", async () => {
    const build = await createBuild({ userId: "u1", role: "SWE" });
    const [c1, c2] = await Promise.all([
      claimBuild(build.id, "u1"),
      claimBuild(build.id, "u1"),
    ]);
    expect([c1, c2].filter(Boolean)).toHaveLength(1);
    await updateBuildStage(build.id, "done");
    expect(await claimBuild(build.id, "u1")).toBe(true);
  });
});

describe("plans", () => {
  beforeEach(setKeys);

  async function tierOrder(tier: "starter" | "pro" | "proPlus" | "sprint90", orderId: string) {
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ id: orderId }))));
    try {
      return await createRazorpayOrder({ userId: "u1", tier });
    } finally {
      vi.unstubAllGlobals();
    }
  }

  it("charges each tier its own price and grants its days and sends", async () => {
    const starter = await tierOrder("starter", "order_s");
    expect(starter.amount).toBe(DEFAULT_PLANS.starter.pricePaise);
    await pay("order_s");
    expect(await daysLeft()).toBe(7);
    expect(await getPass("u1")).toMatchObject({ tier: "starter", sends: 50, sent: 0, sendsPerDay: 20 });

    expect((await tierOrder("proPlus", "order_p")).amount).toBe(DEFAULT_PLANS.proPlus.pricePaise);
    await pay("order_p");
    expect(await daysLeft()).toBe(37);
    expect(await getPass("u1")).toMatchObject({ tier: "proPlus", sends: 550, sendsPerDay: 50 });

    const sprint = await tierOrder("sprint90", "order_s90");
    expect(sprint.amount).toBe(DEFAULT_PLANS.sprint90.pricePaise);
    await pay("order_s90");
    expect(await daysLeft()).toBe(127);
    expect(await getPass("u1")).toMatchObject({ tier: "sprint90", sends: 1750, sendsPerDay: 50 });
  });

  it("refuses a tier that isn't on sale and makes no order", async () => {
    await getStore().set("config", "plans", { proPlus: { forSale: false } });
    await expect(tierOrder("proPlus", "order_x")).rejects.toThrow("isn't on sale");
    expect(await findPaymentOrderByRazorpayOrderId("order_x")).toBeNull();
  });

  it("takes back the sends a refunded order added, never below those already used", async () => {
    await tierOrder("pro", "order_a");
    await pay("order_a");
    const pass = (await getPass("u1"))!;
    await getStore().set("subscriptions", "u1", { ...pass, sent: 40 });
    await webhook("refund.processed", payment("order_a", { amount_refunded: DEFAULT_PLANS.pro.pricePaise }));
    expect((await getPass("u1"))?.sends).toBe(40);
  });
});
