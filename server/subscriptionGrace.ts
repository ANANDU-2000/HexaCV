/**
 * F4 — subscription grace (3 days default).
 * Do not hard-cut paid access when endDate passes or payment fails.
 *
 * One current subscription per user, at subscriptions/{userId}.
 */
import { randomUUID } from "crypto";
import { getStore } from "./store";

export type Subscription = {
  id: string;
  userId: string;
  tier: string;
  status: string;
  provider: string;
  referenceId: string | null;
  startDate: Date;
  endDate: Date | null;
  graceUntil: Date | null;
};

export type SubscriptionView = Subscription & { inGrace: boolean };

export function getGraceDays(): number {
  const n = parseInt(process.env.SUBSCRIPTION_GRACE_DAYS || "3", 10);
  return Number.isFinite(n) && n > 0 ? n : 3;
}

function freeView(userId: string): SubscriptionView {
  return {
    id: "free",
    userId,
    tier: "free",
    status: "active",
    provider: "local",
    referenceId: null,
    startDate: new Date(),
    endDate: null,
    graceUntil: null,
    inGrace: false,
  };
}

/** A new 30-day record (no end date for free). */
export function newSubscription(
  userId: string,
  tier: string,
  opts?: { provider?: string; referenceId?: string }
): Subscription {
  return {
    id: randomUUID(),
    userId,
    tier,
    status: "active",
    provider: opts?.provider || "razorpay",
    referenceId: opts?.referenceId ?? null,
    startDate: new Date(),
    endDate:
      tier === "free"
        ? null
        : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
    graceUntil: null,
  };
}

export async function updateSubscription(
  userId: string,
  tier: string,
  opts?: { provider?: string; referenceId?: string }
): Promise<Subscription> {
  const sub = newSubscription(userId, tier, opts);
  await getStore().set("subscriptions", String(userId), sub);
  return sub;
}

async function loadCurrent(userId: string): Promise<Subscription | null> {
  const row = await getStore().get<Subscription>(
    "subscriptions",
    String(userId)
  );
  return row && (row.status === "active" || row.status === "grace")
    ? row
    : null;
}

/**
 * Enter grace keeping tier. Idempotent if already in grace with future graceUntil.
 */
export async function enterGracePeriod(
  userId: string,
  reason: string
): Promise<SubscriptionView> {
  const row = await loadCurrent(userId);
  if (!row || row.tier === "free") {
    console.info(
      `[subscriptionGrace] skip enterGrace user=${userId} reason=${reason} (no paid sub)`
    );
    return freeView(userId);
  }

  if (row.status === "grace" && (row.graceUntil?.getTime() ?? 0) > Date.now()) {
    return { ...row, inGrace: true };
  }

  const graceUntil = new Date(
    Date.now() + getGraceDays() * 24 * 60 * 60 * 1000
  );
  const updated = { ...row, status: "grace", graceUntil };
  await getStore().set("subscriptions", String(userId), updated);
  console.info(
    `[subscriptionGrace] entered grace user=${userId} until=${graceUntil.toISOString()} reason=${reason}`
  );
  return { ...updated, inGrace: true };
}

export async function expireGraceIfNeeded(userId: string): Promise<boolean> {
  const row = await loadCurrent(userId);
  if (!row || row.status !== "grace") return false;
  if ((row.graceUntil?.getTime() ?? 0) > Date.now()) return false;

  await updateSubscription(userId, "free", {
    provider: row.provider || "razorpay",
    referenceId: row.referenceId || undefined,
  });
  console.info(`[subscriptionGrace] grace expired → free user=${userId}`);
  return true;
}

/**
 * Resolve subscription with F4 grace transitions. Used by getSubscription.
 */
export async function resolveSubscriptionWithGrace(
  userId: string
): Promise<SubscriptionView> {
  await expireGraceIfNeeded(userId);

  const row = await loadCurrent(userId);
  if (!row || row.tier === "free") return freeView(userId);

  // Active paid but period ended → enter grace (no hard-cut)
  if (row.status === "active" && row.endDate && row.endDate < new Date()) {
    return enterGracePeriod(userId, "endDate_passed");
  }

  return { ...row, inGrace: row.status === "grace" };
}

export function isEffectivelyPaid(sub: {
  tier?: string;
  status?: string;
  inGrace?: boolean;
  graceUntil?: Date | null;
}): boolean {
  const tier = (sub.tier || "free").toLowerCase();
  if (!tier || tier === "free") return false;
  if (sub.inGrace) return true;
  if (sub.status === "grace") {
    const until = sub.graceUntil ? new Date(sub.graceUntil).getTime() : 0;
    return until > Date.now();
  }
  return sub.status === "active";
}
