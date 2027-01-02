const IST = "Asia/Kolkata";

export const money = (paise: number) => `₹${(paise / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

/** Small AI costs need more places than a cent. */
export const usd = (value: number) => `$${value.toFixed(value !== 0 && Math.abs(value) < 1 ? 4 : 2)}`;

/** Every mark on an axis gets the same number of places. */
export const usdAxis = (value: number, step: number) => `$${value.toFixed(step >= 1 ? 0 : Math.max(2, -Math.floor(Math.log10(step))))}`;

export const count = (value: number) => value.toLocaleString("en-IN");

export const plural = (n: number, one: string, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;

/** Times are shown as they are in India, wherever the admin is. */
export const when = (value: Date | string | null | undefined) =>
  value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: IST }) : "—";

export const onDay = (value: Date | string | null | undefined) =>
  value ? new Date(value).toLocaleDateString("en-IN", { dateStyle: "medium", timeZone: IST }) : "—";

/** A YYYY-MM-DD day, which has no time zone of its own. */
export const shortDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

const PLANS: Record<string, string> = { free: "Free", starter: "Starter", pro: "Pro", proPlus: "Pro Plus", sprint90: "Sprint 90" };
export const planName = (tier: string) => PLANS[tier] ?? tier;
export const PLAN_OPTIONS = Object.entries(PLANS).map(([value, label]) => ({ value, label }));
