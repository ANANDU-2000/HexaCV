export const ENV = {
  isProduction: process.env.NODE_ENV === "production",
  openrouterApiUrl: process.env.OPENROUTER_API_URL ?? "https://openrouter.ai/api/v1",
  openrouterApiKey: process.env.OPENROUTER_API_KEY ?? "",
  openrouterModel: process.env.OPENROUTER_MODEL || "deepseek/deepseek-v4.1-flash",
  /** A3: requests/minute soft-cap (failover at 80%). */
  aiRpmLimit: process.env.AI_RPM_LIMIT ?? "60",
  /** A3: requests/day soft-cap (failover at 90%). */
  aiRpdLimit: process.env.AI_RPD_LIMIT ?? "2000",
  /** A3: comma-separated ordered fallback model ids. */
  aiFallbackModels: process.env.AI_FALLBACK_MODELS ?? "",
  /** B3: daily global USD spend ceiling (premium stripped when hit). */
  aiDailySpendCeilingUsd: process.env.AI_DAILY_SPEND_CEILING_USD ?? "5",
  /** B3: daily LLM call quotas by plan tier. */
  aiQuotaGuest: process.env.AI_QUOTA_GUEST ?? "3",
  aiQuotaFree: process.env.AI_QUOTA_FREE ?? "20",
  aiQuotaPaid: process.env.AI_QUOTA_PAID ?? "300",
  /** Most one person's AI calls may cost in any 30 days. */
  aiBudgetFreeUsd: process.env.AI_USER_BUDGET_FREE_USD ?? "0.25",
  aiBudgetPaidUsd: process.env.AI_USER_BUDGET_PAID_USD ?? "4",
  razorpayKeyId: process.env.RAZORPAY_KEY_ID ?? "",
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET ?? "",
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET ?? "",
};


