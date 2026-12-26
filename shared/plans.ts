/**
 * Plan price and limits. These are the defaults; the server reads overrides from
 * the `config/plans` document, so they can change without a deploy.
 *
 * One credit tailors one application (up to 3 drafts), builds one resume or
 * runs one AI check.
 */
export type Plans = {
  free: { creditsPerMonth: number };
  pro: { pricePaise: number; days: number; credits: number };
};

export const DEFAULT_PLANS: Plans = {
  free: { creditsPerMonth: 2 },
  pro: { pricePaise: 29900, days: 30, credits: 60 },
};

export const rupees = (paise: number) =>
  `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
