/**
 * Plan prices and limits. These are the defaults; the server reads overrides from
 * the `config/plans` document, so they can change without a deploy.
 *
 * One credit tailors one application by hand (up to 3 drafts), builds one resume
 * or runs one AI check. Auto Apply uses sends instead: one send is used only when
 * Gmail accepts the email, never for a test, a failure or a duplicate.
 *
 * A day's limit covers every way of applying: emails, cloud forms and the forms
 * the person submits with Fast Apply. Fast Apply uses none of the sends.
 *
 * Both are upper limits, not a promise: the agent applies only to jobs that fit.
 */
import { FAST_APPLY_URL } from "./fastApply";

export type PaidTier = "starter" | "pro" | "proPlus" | "sprint90";

export type PaidPlan = {
  name: string;
  pricePaise: number;
  days: number;
  credits: number;
  /** Most applications on one day, all ways together. */
  sendsPerDay: number;
  /** Applications Hexa sends on this pass in all, by email or cloud form. */
  sends: number;
  /** False hides it from checkout without removing it for people who hold it. */
  forSale: boolean;
};

export type Plans = {
  /** `sends` is once per account, not every month. */
  free: { creditsPerMonth: number; sendsPerDay: number; sends: number };
  starter: PaidPlan;
  pro: PaidPlan;
  proPlus: PaidPlan;
  sprint90: PaidPlan;
};

export const PAID_TIERS: readonly PaidTier[] = ["starter", "pro", "proPlus", "sprint90"];

export const isPaidTier = (tier: unknown): tier is PaidTier =>
  typeof tier === "string" && (PAID_TIERS as readonly string[]).includes(tier);

export const DEFAULT_PLANS: Plans = {
  free: { creditsPerMonth: 2, sendsPerDay: 5, sends: 5 },
  starter: { name: "Starter", pricePaise: 14900, days: 7, credits: 15, sendsPerDay: 20, sends: 50, forSale: true },
  pro: { name: "Pro", pricePaise: 49900, days: 30, credits: 60, sendsPerDay: 35, sends: 250, forSale: true },
  proPlus: { name: "Pro Plus", pricePaise: 99900, days: 30, credits: 120, sendsPerDay: 50, sends: 500, forSale: true },
  sprint90: { name: "Sprint 90", pricePaise: 249900, days: 90, credits: 300, sendsPerDay: 50, sends: 1200, forSale: true },
};

/** Most a person can really reach in a day before Fast Apply is published: 20 emails and 10 cloud forms. */
const WITHOUT_FAST_APPLY = 30;
/** A plan's daily number as we may advertise it today. */
export const advertisedPerDay = (perDay: number) => (FAST_APPLY_URL ? perDay : Math.min(perDay, WITHOUT_FAST_APPLY));

export const rupees = (paise: number) =>
  `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/** A tier as the pricing and billing pages offer it. */
export type PlanOffer = PaidPlan & { tier: PaidTier; hasSends: boolean };

/**
 * The tiers the server actually sells. A tier the server doesn't return isn't
 * offered, so a page can never show a price the server won't charge, even when
 * the site is deployed before the server.
 */
export function offersFrom(data: unknown): PlanOffer[] {
  const plans = (data ?? {}) as Record<string, Partial<PaidPlan> | undefined>;
  return PAID_TIERS.flatMap(tier => {
    const saved = plans[tier];
    if (!saved || typeof saved.pricePaise !== "number" || saved.forSale === false) return [];
    return [{ ...DEFAULT_PLANS[tier], ...saved, name: saved.name || DEFAULT_PLANS[tier].name, tier, hasSends: typeof saved.sends === "number" }];
  });
}
