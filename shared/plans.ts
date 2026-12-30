/**
 * Plan prices and limits. These are the defaults; the server reads overrides from
 * the `config/plans` document, so they can change without a deploy.
 *
 * One credit tailors one application by hand (up to 3 drafts), builds one resume
 * or runs one AI check. Auto Apply uses sends instead: one send is used only when
 * Gmail accepts the email, never for a test, a failure or a duplicate.
 *
 * Sends are upper limits, not a promise: the agent sends only when it finds
 * eligible jobs that ask for applications by email.
 */
export type PaidTier = "starter" | "pro" | "proPlus" | "sprint90";

export type PaidPlan = {
  name: string;
  pricePaise: number;
  days: number;
  credits: number;
  /** Most Auto Apply emails on one day. */
  sendsPerDay: number;
  /** Auto Apply emails the pass includes in all. */
  sends: number;
  /** False hides it from checkout without removing it for people who hold it. */
  forSale: boolean;
};

export type Plans = {
  free: { creditsPerMonth: number };
  starter: PaidPlan;
  pro: PaidPlan;
  proPlus: PaidPlan;
  sprint90: PaidPlan;
};

export const PAID_TIERS: readonly PaidTier[] = ["starter", "pro", "proPlus", "sprint90"];

export const isPaidTier = (tier: unknown): tier is PaidTier =>
  typeof tier === "string" && (PAID_TIERS as readonly string[]).includes(tier);

export const DEFAULT_PLANS: Plans = {
  free: { creditsPerMonth: 2 },
  starter: { name: "Starter", pricePaise: 14900, days: 7, credits: 15, sendsPerDay: 5, sends: 25, forSale: true },
  pro: { name: "Pro", pricePaise: 49900, days: 30, credits: 60, sendsPerDay: 10, sends: 100, forSale: true },
  proPlus: { name: "Pro Plus", pricePaise: 99900, days: 30, credits: 120, sendsPerDay: 20, sends: 200, forSale: true },
  sprint90: { name: "Sprint 90", pricePaise: 249900, days: 90, credits: 300, sendsPerDay: 15, sends: 600, forSale: true },
};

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
