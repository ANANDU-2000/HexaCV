/**
 * Plan config and the Pro pass: a one-time purchase that lasts a fixed number of
 * days. One record per user, at subscriptions/{userId}.
 */
import { DEFAULT_PLANS, PAID_TIERS, isPaidTier, type PaidPlan, type PaidTier, type Plans } from "../../shared/plans";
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
  /** Auto Apply emails bought, and how many Gmail has accepted. Older passes have neither. */
  sends?: number;
  sent?: number;
  /** Of `sends`, how many were left unused on an earlier pass. */
  carried?: number;
  /** Most applications on one day, from the largest tier bought. */
  sendsPerDay?: number;
  /** The daily number is from the larger limits of January 2027. */
  raised?: boolean;
};

export type PassView = { tier: string; endDate: Date | null };

/** What one purchase adds to a pass. */
export type PassGrant = { days: number; credits: number; sends?: number; sendsPerDay?: number };

const whole = (value: unknown, fallback: number, min: number) =>
  Number.isInteger(value) && (value as number) >= min ? (value as number) : fallback;

function readPaid(saved: Partial<PaidPlan> | undefined, fallback: PaidPlan): PaidPlan {
  return {
    name: typeof saved?.name === "string" && saved.name.trim() ? saved.name.trim().slice(0, 40) : fallback.name,
    // Razorpay's smallest charge is 100 paise.
    pricePaise: whole(saved?.pricePaise, fallback.pricePaise, 100),
    days: whole(saved?.days, fallback.days, 1),
    credits: whole(saved?.credits, fallback.credits, 0),
    sendsPerDay: whole(saved?.sendsPerDay, fallback.sendsPerDay, 0),
    sends: whole(saved?.sends, fallback.sends, 0),
    forSale: typeof saved?.forSale === "boolean" ? saved.forSale : fallback.forSale,
  };
}

export async function getPlans(): Promise<Plans> {
  const saved = await getStore().get<{
    free?: Partial<Plans["free"]>;
    starter?: Partial<PaidPlan>;
    pro?: Partial<PaidPlan>;
    proPlus?: Partial<PaidPlan>;
    sprint90?: Partial<PaidPlan>;
  }>("config", "plans");
  return {
    free: {
      creditsPerMonth: whole(saved?.free?.creditsPerMonth, DEFAULT_PLANS.free.creditsPerMonth, 0),
      sendsPerDay: whole(saved?.free?.sendsPerDay, DEFAULT_PLANS.free.sendsPerDay, 0),
      sends: whole(saved?.free?.sends, DEFAULT_PLANS.free.sends, 0),
    },
    starter: readPaid(saved?.starter, DEFAULT_PLANS.starter),
    pro: readPaid(saved?.pro, DEFAULT_PLANS.pro),
    proPlus: readPaid(saved?.proPlus, DEFAULT_PLANS.proPlus),
    sprint90: readPaid(saved?.sprint90, DEFAULT_PLANS.sprint90),
  };
}

/** The plan a tier name stands for; anything unknown counts as Pro, the tier older passes hold. */
export function planFor(plans: Plans, tier: string): PaidPlan {
  return isPaidTier(tier) ? plans[tier] : plans.pro;
}

export { PAID_TIERS, type PaidTier };

/** Passes bought before the daily limits went up get the new ones too. */
const RAISED: Record<number, number> = { 5: 20, 10: 35, 15: 50, 20: 50 };
export const perDayOf = (pass: Pass): number => (pass.raised ? pass.sendsPerDay ?? 0 : RAISED[pass.sendsPerDay ?? 0] ?? pass.sendsPerDay ?? 0);

export function isActivePass(pass: Pass | null | undefined): pass is Pass {
  return Boolean(
    pass && pass.tier !== "free" && pass.endDate && pass.endDate.getTime() > Date.now()
  );
}

export function isEffectivelyPaid(sub: PassView): boolean {
  return sub.tier !== "free";
}

/**
 * Buying again while a pass is running adds to it. Sends the agent couldn't use
 * on an earlier pass, because it found no suitable jobs, carry over too.
 */
export function extendPass(
  current: Pass | null,
  userId: string,
  add: PassGrant,
  provider: string,
  tier = "pro"
): Pass {
  const addSends = add.sends ?? 0;
  if (isActivePass(current)) {
    return {
      ...current,
      tier,
      provider,
      endDate: new Date(current.endDate.getTime() + add.days * DAY),
      credits: current.credits + add.credits,
      sends: (current.sends ?? 0) + addSends,
      sent: current.sent ?? 0,
      sendsPerDay: Math.max(perDayOf(current), add.sendsPerDay ?? 0),
      raised: true,
    };
  }
  const now = Date.now();
  const prior = current as Pass | null;
  const leftOver = prior ? Math.max(0, (prior.sends ?? 0) - (prior.sent ?? 0)) : 0;
  return {
    userId,
    tier,
    provider,
    startDate: new Date(now),
    endDate: new Date(now + add.days * DAY),
    credits: add.credits,
    used: 0,
    sends: addSends + leftOver,
    carried: leftOver,
    sent: 0,
    sendsPerDay: add.sendsPerDay ?? 0,
    raised: true,
  };
}

/** A refund takes back the days, credits and sends that order added. */
export function shrinkPass(current: Pass, remove: PassGrant): Pass {
  return {
    ...current,
    endDate: new Date(current.endDate.getTime() - remove.days * DAY),
    credits: Math.max(current.used, current.credits - remove.credits),
    sends: Math.max(current.sent ?? 0, (current.sends ?? 0) - (remove.sends ?? 0)),
  };
}

/**
 * A refund of an order whose own pass has ended. The running pass is left alone,
 * apart from unused sends that order carried into it.
 */
export function dropCarried(current: Pass, remove: PassGrant): Pass {
  const back = Math.min(current.carried ?? 0, remove.sends ?? 0);
  return {
    ...current,
    carried: (current.carried ?? 0) - back,
    sends: Math.max(current.sent ?? 0, (current.sends ?? 0) - back),
  };
}

/** Applications this pass allows in a day, and how many Hexa can still send on it. Null: no pass. */
export function sendRoom(pass: Pass | null | undefined): { perDay: number; left: number } | null {
  if (!isActivePass(pass)) return null;
  // A pass bought before sends existed keeps working under the person's own limits.
  if (pass.sends === undefined) return { perDay: Number.POSITIVE_INFINITY, left: Number.POSITIVE_INFINITY };
  return { perDay: perDayOf(pass), left: Math.max(0, pass.sends - (pass.sent ?? 0)) };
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
  const plan = planFor(plans, tier);
  await getStore().transaction(async tx => {
    const current = await tx.get<Pass>("subscriptions", String(userId));
    if (tier === "free") {
      if (current) {
        tx.set("subscriptions", String(userId), { ...current, tier: "free", endDate: new Date() });
      }
      return;
    }
    tx.set("subscriptions", String(userId), extendPass(current, String(userId), plan, "admin", isPaidTier(tier) ? tier : "pro"));
  });
  return getPassView(userId);
}
