/** Paid access is granted only for a correctly signed payment, and only once. */
import { createHmac } from "crypto";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { getCreditBalance } from "./credits";
import {
  createRazorpayOrder,
  fulfillVerifiedPayment,
  verifyAndFulfillCheckout,
} from "./payments/razorpay";
import { registerRazorpayWebhook } from "./razorpayWebhook";
import { getStore, resetStoreForTests } from "./store";

const KEY_SECRET = "test_key_secret";

function setKeys() {
  process.env.RAZORPAY_KEY_ID = "rzp_test_unit";
  process.env.RAZORPAY_KEY_SECRET = KEY_SECRET;
}

function clearKeys() {
  delete process.env.RAZORPAY_KEY_ID;
  delete process.env.RAZORPAY_KEY_SECRET;
  delete process.env.RAZORPAY_WEBHOOK_SECRET;
}

async function order(tier = "build") {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify({ id: "order_unit1" })))
  );
  const created = await createRazorpayOrder({ userId: "u1", tier });
  vi.unstubAllGlobals();
  return created;
}

const sign = (orderId: string, paymentId: string) =>
  createHmac("sha256", KEY_SECRET)
    .update(`${orderId}|${paymentId}`)
    .digest("hex");

beforeEach(() => {
  resetStoreForTests();
  clearKeys();
});
afterAll(clearKeys);

describe("Razorpay fails closed", () => {
  it("creates no order when keys are missing", async () => {
    await expect(
      createRazorpayOrder({ userId: "u1", tier: "build" })
    ).rejects.toThrow("Payments are not configured");
  });

  it("rejects a forged signature and grants nothing", async () => {
    setKeys();
    const { orderId } = await order();
    await expect(
      verifyAndFulfillCheckout({
        userId: "u1",
        orderId,
        paymentId: "pay_1",
        signature: "sandbox",
      })
    ).rejects.toThrow("Invalid Razorpay payment signature");
    expect(await getCreditBalance("u1")).toBe(0);
  });

  it("grants once for a signed payment, even if reported twice", async () => {
    setKeys();
    const { orderId } = await order("build_3");
    const input = {
      userId: "u1",
      orderId,
      paymentId: "pay_1",
      signature: sign(orderId, "pay_1"),
    };
    const [first, second] = await Promise.all([
      verifyAndFulfillCheckout(input),
      verifyAndFulfillCheckout(input),
    ]);
    expect([first.duplicate, second.duplicate].sort()).toEqual([false, true]);
    expect(await getCreditBalance("u1")).toBe(3);
  });

  it("refuses another user's order", async () => {
    setKeys();
    const { orderId } = await order();
    await expect(
      verifyAndFulfillCheckout({
        userId: "u2",
        orderId,
        paymentId: "pay_1",
        signature: sign(orderId, "pay_1"),
      })
    ).rejects.toThrow("does not belong");
  });

  it("does not grant again for a refunded order", async () => {
    setKeys();
    const { orderId } = await order();
    const stored = await getStore().get<object>("paymentOrders", orderId);
    await getStore().set("paymentOrders", orderId, {
      ...stored,
      status: "refunded",
    });
    const result = await fulfillVerifiedPayment({ razorpayOrderId: orderId });
    expect(result.duplicate).toBe(true);
    expect(await getCreditBalance("u1")).toBe(0);
  });

  it("rejects webhooks when no webhook secret is set", async () => {
    const app = express();
    registerRazorpayWebhook(app);
    const server = createServer(app);
    await new Promise<void>(done => server.listen(0, "127.0.0.1", done));
    const { port } = server.address() as AddressInfo;
    const res = await fetch(`http://127.0.0.1:${port}/api/webhooks/razorpay`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: "payment.captured" }),
    });
    server.close();
    expect(res.status).toBe(503);
  });
});
