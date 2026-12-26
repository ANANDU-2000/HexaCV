/** What is configured and what is failing. Reports yes or no, never a value. */
import { isAiPaused } from "../apiKeyManager";
import { countAdmins } from "../db";
import { readIndex } from "../jobs/jobIndex";
import { isJSearchConfigured } from "../jobs/providers";
import { getJobSettings, listSources } from "../jobs/sources";
import { getRazorpayWebhookSecret, paymentMode } from "../payments/razorpay";
import { getAiQuotaConfig, getGlobalSpendUsdToday } from "../usageTracker";

export type HealthCheck = { name: string; state: "ok" | "warn" | "fail"; detail: string };

const AI_KEYS = [
  "OPENROUTER_API_KEY",
  "OPENAI_API_KEY",
  "GEMINI_API_KEY",
  "GROK_API_KEY",
  "OPENCODE_API_KEY",
  "BYNARA_API_KEY",
  "TOKENROUTER_API_KEY",
];

export async function getHealth(): Promise<HealthCheck[]> {
  const [index, settings, sources, admins, spend] = await Promise.all([
    readIndex(),
    getJobSettings(),
    listSources(),
    countAdmins(),
    getGlobalSpendUsdToday(),
  ]);
  const ageHours = index.builtAt ? (Date.now() - Date.parse(index.builtAt)) / 3_600_000 : null;
  const failing = sources.filter(s => s.enabled && s.lastStatus === "error");
  const ceiling = getAiQuotaConfig().dailySpendCeilingUsd;
  const mode = paymentMode();
  const checks: HealthCheck[] = [
    process.env.DATA_STORE === "memory"
      ? { name: "Database", state: "warn", detail: "In memory: nothing is kept after a restart." }
      : { name: "Database", state: "ok", detail: "Firestore answered." },
    AI_KEYS.some(key => process.env[key])
      ? { name: "AI provider", state: "ok", detail: "A key is set." }
      : { name: "AI provider", state: "fail", detail: "No key. Set OPENROUTER_API_KEY." },
    isAiPaused()
      ? { name: "AI switch", state: "warn", detail: "AI is paused." }
      : { name: "AI switch", state: "ok", detail: "AI is on." },
    {
      name: "AI spend today",
      state: spend >= ceiling ? "warn" : "ok",
      detail: `$${spend.toFixed(2)} of the $${ceiling.toFixed(2)} daily ceiling`,
    },
    {
      name: "Payments",
      state: mode === "off" ? "warn" : "ok",
      detail: mode === "off" ? "Off: Razorpay keys are missing." : `Razorpay ${mode} mode.`,
    },
    getRazorpayWebhookSecret()
      ? { name: "Payment webhook", state: "ok", detail: "Secret is set." }
      : { name: "Payment webhook", state: mode === "off" ? "warn" : "fail", detail: "No webhook secret, so events are refused." },
    isJSearchConfigured()
      ? { name: "Job search API", state: "ok", detail: "JSearch key is set." }
      : { name: "Job search API", state: "warn", detail: "No JSearch key: company boards only." },
    ageHours === null
      ? { name: "Job refresh", state: "fail", detail: "Jobs have never been loaded." }
      : {
          name: "Job refresh",
          state: ageHours > settings.intervalHours * 2 ? "fail" : "ok",
          detail: `Last refresh ${Math.round(ageHours)} h ago; every ${settings.intervalHours} h expected.`,
        },
    failing.length
      ? { name: "Job sources", state: "warn", detail: `${failing.length} failing: ${failing.map(s => s.company || s.token).join(", ")}` }
      : { name: "Job sources", state: "ok", detail: `${sources.filter(s => s.enabled).length} on, none failing.` },
    admins > 0
      ? { name: "Admins", state: "ok", detail: `${admins} admin account${admins === 1 ? "" : "s"}.` }
      : { name: "Admins", state: "fail", detail: "No admin account." },
  ];
  return checks;
}
