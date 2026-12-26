/**
 * Plan config and the Pro pass: a one-time purchase that lasts a fixed number of
 * days. One record per user, at subscriptions/{userId}.
 */
import { DEFAULT_PLANS, type Plans } from "../../shared/plans";
import { getStore } from "../store";

const DAY = 24 * 60 * 60 * 1000;

export type Pass = {
  userId: string;
  tier: string;
  provider: string;
  startDate: Date;
  endDate: Date;
  /** Credits bought for this pass, and how many are spent. */
  credits: number;
  used: number;
};

export type PassView = { tier: string; endDate: Date | null };

export async function getPlans(): Promise<Plans> {
  const saved = await getStore().get<{
    free?: Partial<Plans["free"]>;
    pro?: Partial<Plans["pro"]>;
  }>("config", "plans");
  const whole = (value: unknown, fallback: number, min: number) =>
    Number.isInteger(value) && (value as number) >= min
      ? (value as number)
      : fallback;
  const { free, pro } = DEFAULT_PLANS;
  return {
    free: {
      creditsPerMonth: whole(saved?.free?.creditsPerMonth, free.creditsPerMonth, 0),
    },
    pro: {
      // Razorpay's smallest charge is 100 paise.
      pricePaise: whole(saved?.pro?.pricePaise, pro.pricePaise, 100),
      days: whole(saved?.pro?.days, pro.days, 1),
      credits: whole(saved?.pro?.credits, pro.credits, 1),
    },
  };
}

export function isActivePass(pass: Pass | null | undefined): pass is Pass {
  return Boolean(
    pass && pass.tier !== "free" && pass.endDate && pass.endDate.getTime() > Date.now()
  );
}

export function isEffectivelyPaid(sub: PassView): boolean {
  return sub.tier !== "free";
}

/** Buying again while a pass is running adds to it. */
export function extendPass(
  current: Pass | null,
  userId: string,
  add: { days: number; credits: number },
  provider: string,
  tier = "pro"
): Pass {
  if (isActivePass(current)) {
    return {
      ...current,
      tier,
      provider,
      endDate: new Date(current.endDate.getTime() + add.days * DAY),
      credits: current.credits + add.credits,
    };
  }
  const now = Date.now();
  return {
    userId,
    tier,
    provider,
    startDate: new Date(now),
    endDate: new Date(now + add.days * DAY),
    credits: add.credits,
    used: 0,
  };
}

/** A refund takes back the days and credits that order added. */
export function shrinkPass(
  current: Pass,
  remove: { days: number; credits: number }
): Pass {
  return {
    ...current,
    endDate: new Date(current.endDate.getTime() - remove.days * DAY),
    credits: Math.max(0, current.credits - remove.credits),
  };
}

export function getPass(userId: string): Promise<Pass | null> {
  return getStore().get<Pass>("subscriptions", String(userId));
}

export async function getPassView(userId: string): Promise<PassView> {
  const pass = await getPass(userId);
  return isActivePass(pass)
    ? { tier: pass.tier, endDate: pass.endDate }
    : { tier: "free", endDate: null };
}

/** Admin grant, outside payment: adds a pass, or ends it with tier "free". */
export async function setPass(userId: string, tier: string): Promise<PassView> {
  const plans = await getPlans();
  await getStore().transaction(async tx => {
    const current = await tx.get<Pass>("subscriptions", String(userId));
    if (tier === "free") {
      if (current) {
        tx.set("subscriptions", String(userId), { ...current, tier: "free", endDate: new Date() });
      }
      return;
    }
    tx.set("subscriptions", String(userId), extendPass(current, String(userId), plans.pro, "admin", tier));
  });
  return getPassView(userId);
}
