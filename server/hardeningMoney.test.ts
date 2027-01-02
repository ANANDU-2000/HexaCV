/**
 * HX-04, 05, 14: refunds that can be retried safely, a model key that only goes
 * to the provider, and errors that don't carry someone else's text.
 */
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import express from "express";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LimitError, publicReason } from "./_core/limitError";
import { getPassView } from "./billing/plans";
import { clearRuntimeConfigCache, getConfigValue, setConfigValue } from "./config/runtimeConfig";
import {
  adminRefundPaymentOrder,
  createRazorpayOrder,
  findPaymentOrderByRazorpayOrderId,
  verifyAndFulfillCheckout,
} from "./payments/razorpay";
import { handleRazorpayEvent, registerRazorpayWebhook } from "./razorpayWebhook";
import { getStore, resetStoreForTests } from "./store";
import { createHmac } from "node:crypto";

const hmac = (secret: string, text: string) => createHmac("sha256", secret).update(text).digest("hex");

async function paidOrder() {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ id: "order_1" }))));
  await createRazorpayOrder({ userId: "u1" });
  vi.unstubAllGlobals();
  await verifyAndFulfillCheckout({ userId: "u1", orderId: "order_1", paymentId: "pay_1", signature: hmac("unit_secret", "order_1|pay_1") });
  return (await findPaymentOrderByRazorpayOrderId("order_1"))!;
}

beforeEach(() => {
  resetStoreForTests();
  clearRuntimeConfigCache();
  vi.stubEnv("RAZORPAY_KEY_ID", "rzp_test_unit");
  vi.stubEnv("RAZORPAY_KEY_SECRET", "unit_secret");
  vi.stubEnv("RAZORPAY_WEBHOOK_SECRET", "unit_webhook");
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("refunds", () => {
  it("sends the same Razorpay idempotency header when retried after a timeout", async () => {
    const order = await paidOrder();
    const sent: Record<string, string>[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => {
      if (!url.endsWith("/refund")) return new Response("{}");
      sent.push(init!.headers as Record<string, string>);
      if (sent.length === 1) throw new Error("The operation was aborted due to timeout");
      return new Response("{}");
    }));
    const input = { paymentOrderId: order.id, reason: "test", adminUserId: "a1" };
    await expect(adminRefundPaymentOrder(input)).rejects.toThrow("timeout");
    await adminRefundPaymentOrder(input);
    expect(sent.map(headers => headers["X-Refund-Idempotency"])).toEqual([`refund_${order.id}`, `refund_${order.id}`]);
    expect(`refund_${order.id}`).toMatch(/^[A-Za-z0-9_-]{10,}$/);
  });

  const refundEvent = (amount: number | undefined) => ({
    event: "refund.processed",
    payload: { refund: { entity: { payment_id: "pay_1", ...(amount !== undefined && { amount }) } } },
  });

  it("does not take the pass on a partial or unsized refund that has no payment entity", async () => {
    await paidOrder();
    await handleRazorpayEvent(refundEvent(100));
    await handleRazorpayEvent(refundEvent(undefined));
    expect((await getPassView("u1")).tier).toBe("pro");
  });

  it("takes it on a full one", async () => {
    const order = await paidOrder();
    await handleRazorpayEvent(refundEvent(order.amountPaise));
    expect((await getPassView("u1")).tier).toBe("free");
  });
});

describe("webhook answers", () => {
  it("does not repeat an internal error to the caller", async () => {
    await paidOrder();
    const app = express();
    registerRazorpayWebhook(app);
    const server = createServer(app);
    await new Promise<void>(done => server.listen(0, "127.0.0.1", done));
    const send = async (body: string) => {
      const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/api/webhooks/razorpay`, {
        method: "POST",
        headers: { "content-type": "application/json", "x-razorpay-signature": hmac("unit_webhook", body) },
        body,
      });
      return [res.status, await res.text()];
    };
    vi.spyOn(getStore(), "transaction").mockRejectedValueOnce(new Error("firestore path projects/secret-internal"));
    const failed = await send(JSON.stringify({ event: "payment.failed", payload: { payment: { entity: { order_id: "order_1" } } } }));
    expect(failed).toEqual([500, "Webhook processing failed"]);
    expect(await send("{oops")).toEqual([400, "Invalid payload"]);
    server.close();
    vi.restoreAllMocks();
  });
});

describe("where the model key is sent", () => {
  it("accepts only OpenRouter from the admin panel", async () => {
    for (const url of ["https://attacker.example/v1", "https://openrouter.ai.attacker.example/v1", "https://openrouter.ai@attacker.example/v1"]) {
      await expect(setConfigValue("OPENROUTER_API_URL", url, "admin")).rejects.toThrow(/openrouter\.ai/);
    }
    await expect(setConfigValue("OPENROUTER_API_URL", "https://openrouter.ai/api/v1", "admin")).resolves.toBeTruthy();
  });

  it("ignores an address saved before this rule", async () => {
    await getStore().set("config", "runtime", {
      entries: { OPENROUTER_API_URL: { value: "https://attacker.example/v1", updatedAt: "", updatedBy: "" } },
    });
    await setConfigValue("OPENROUTER_MODEL", "a/b", "admin");
    expect(getConfigValue("OPENROUTER_API_URL")).toBe("https://openrouter.ai/api/v1");
  });

  it("does not allow this computer's address in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    await expect(setConfigValue("OPENROUTER_API_URL", "http://127.0.0.1:4555/v1", "admin")).rejects.toThrow(/openrouter\.ai/);
  });
});

describe("AI failure messages", () => {
  it("repeats our own limit message and nothing from a provider", () => {
    expect(publicReason(new LimitError("Today's AI limit is used up."))).toBe("Today's AI limit is used up.");
    expect(publicReason(new Error("429 insufficient_quota for org org-internal"))).toBe("Please try again.");
  });
});
