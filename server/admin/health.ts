/** What is configured and what is failing. Reports yes or no, never a value. */
import { isAiPaused } from "../apiKeyManager";
import { cloudReady } from "../cloudApply/browser";
import { getCloudSettings, monthUsage } from "../cloudApply/service";
import { getConfigBoolean, getConfigValue, getEncryptionStatus } from "../config/runtimeConfig";
import { countAdmins } from "../db";
import { oauthConfig } from "../gmail/client";
import { readIndex } from "../jobs/jobIndex";
import { isJSearchConfigured } from "../jobs/providers";
import { sourceHealth } from "../jobs/sourceHealth";
import { getJobSettings, listSources, searchRequestsThisMonth } from "../jobs/sources";
import { outlookConfig } from "../outlook/client";
import { getRazorpayKeyId, getRazorpayWebhookSecret, paymentMode } from "../payments/razorpay";
import { getStore } from "../store";
import { getAiQuotaConfig, getGlobalSpendUsdToday, unrecordedCalls } from "../usageTracker";

export type HealthCheck = { name: string; state: "ok" | "warn" | "fail"; detail: string };

export type DbBackendInfo = {
  mode: "firestore" | "firestore-emulator" | "memory";
  label: string;
  projectId: string | null;
  latencyMs: number | null;
};

export async function getDbBackendInfo(): Promise<DbBackendInfo> {
  const projectId =
    process.env.FIREBASE_PROJECT_ID || process.env.VITE_FIREBASE_PROJECT_ID || process.env.GCLOUD_PROJECT || null;
  const started = Date.now();
  try {
    await getStore().get("config", "ai");
  } catch {
    return {
      mode: process.env.DATA_STORE === "memory" ? "memory" : process.env.FIRESTORE_EMULATOR_HOST ? "firestore-emulator" : "firestore",
      label: "Database unreachable",
      projectId,
      latencyMs: null,
    };
  }
  const latencyMs = Date.now() - started;
  if (process.env.DATA_STORE === "memory") {
    return { mode: "memory", label: "Local Memory (dev)", projectId, latencyMs };
  }
  if (process.env.FIRESTORE_EMULATOR_HOST) {
    return { mode: "firestore-emulator", label: "Firestore Emulator", projectId, latencyMs };
  }
  return { mode: "firestore", label: "Firestore Live", projectId, latencyMs };
}

/** What is left on the OpenRouter key, in dollars. Null when the key has no limit or can't be read. */
async function aiCreditLeft(): Promise<number | "unread" | null> {
  const key = getConfigValue("OPENROUTER_API_KEY");
  if (!key) return null;
  try {
    const response = await fetch("https://openrouter.ai/api/v1/key", { headers: { authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(5000) });
    if (!response.ok) return "unread";
    const left = ((await response.json()) as { data?: { limit_remaining?: unknown } }).data?.limit_remaining;
    return typeof left === "number" ? left : null;
  } catch {
    return "unread";
  }
}

export async function getHealth(): Promise<HealthCheck[]> {
  const [dbInfo, index, settings, sources, admins, spend, searches, credit, cloud, cloudMonth, unrecorded] = await Promise.all([
    getDbBackendInfo(),
    readIndex(),
    getJobSettings(),
    listSources(),
    countAdmins(),
    getGlobalSpendUsdToday(),
    searchRequestsThisMonth(),
    aiCreditLeft(),
    getCloudSettings(),
    monthUsage(),
    unrecordedCalls(30),
  ]);
  const encryption = getEncryptionStatus();
  const ageHours = index.builtAt ? (Date.now() - Date.parse(index.builtAt)) / 3_600_000 : null;
  const troubled = sources.filter(s => ["failing", "check"].includes(sourceHealth(s, settings, index.entries).state));
  const ceiling = getAiQuotaConfig().dailySpendCeilingUsd;
  const mode = paymentMode();
  const checks: HealthCheck[] = [
    dbInfo.latencyMs === null
      ? { name: "Database", state: "fail", detail: `${dbInfo.label} (${dbInfo.projectId ?? "no project id"}).` }
      : dbInfo.mode === "memory"
        ? { name: "Database", state: "warn", detail: `Local memory store (${dbInfo.latencyMs}ms). Saved to .data/ in dev only.` }
        : { name: "Database", state: "ok", detail: `${dbInfo.label} (${dbInfo.projectId ?? "default"}) answered in ${dbInfo.latencyMs}ms.` },
    encryption.ready
      ? { name: "Config encryption", state: "ok", detail: encryption.detail }
      : { name: "Config encryption", state: "warn", detail: encryption.detail },
    getConfigValue("OPENROUTER_API_KEY")
      ? { name: "AI provider", state: "ok", detail: `OpenRouter key loaded (${getConfigValue("OPENROUTER_MODEL") || "default model"}).` }
      : { name: "AI provider", state: "fail", detail: "No key. Add OPENROUTER_API_KEY in Admin → Settings." },
    isAiPaused()
      ? { name: "AI switch", state: "warn", detail: "AI is paused." }
      : { name: "AI switch", state: "ok", detail: "AI is on." },
    {
      name: "AI spend today",
      state: spend >= ceiling * 0.8 ? "warn" : "ok",
      detail: `$${spend.toFixed(2)} of the $${ceiling.toFixed(2)} daily ceiling`,
    },
    (() => {
      const liveKey = getRazorpayKeyId().startsWith("rzp_live_");
      const liveOn = getConfigBoolean("RAZORPAY_LIVE");
      if (mode === "off" && liveKey && !liveOn) {
        return {
          name: "Payments",
          state: "warn" as const,
          detail: "Live Razorpay key loaded, but RAZORPAY_LIVE is OFF in Admin → Settings (checkout blocked).",
        };
      }
      return {
        name: "Payments",
        state: mode === "off" ? ("warn" as const) : ("ok" as const),
        detail: mode === "off" ? "Off: Razorpay keys are missing." : `Razorpay ${mode} mode.`,
      };
    })(),
    getRazorpayWebhookSecret()
      ? { name: "Payment webhook", state: "ok", detail: "Secret is set." }
      : { name: "Payment webhook", state: mode === "off" ? "warn" : "fail", detail: "No webhook secret, so events are refused." },
    oauthConfig()
      ? { name: "Gmail OAuth", state: "ok", detail: "Configured (gmail.send scope only)." }
      : { name: "Gmail OAuth", state: "warn", detail: "Not configured. Add Google OAuth keys in Settings." },
    outlookConfig()
      ? { name: "Outlook OAuth", state: "ok", detail: "Configured (Mail.Send scope only)." }
      : { name: "Outlook OAuth", state: "ok", detail: "Optional. Add Entra ID keys when ready." },
    isJSearchConfigured()
      ? { name: "Job search API", state: "ok", detail: "JSearch key is set." }
      : { name: "Job search API", state: "warn", detail: "No JSearch key: direct ATS company boards only." },
    {
      name: "Job search requests",
      state: searches >= settings.searchMonthlyLimit * 0.8 ? "warn" : "ok",
      detail: `${searches} of ${settings.searchMonthlyLimit} JSearch requests used this month.`,
    },
    ...(credit === null
      ? []
      : credit === "unread"
        ? [{ name: "AI credit", state: "warn" as const, detail: "Couldn't read what is left on the OpenRouter key." }]
        : [{ name: "AI credit", state: credit < 1 ? ("warn" as const) : ("ok" as const), detail: `$${credit.toFixed(2)} left on the OpenRouter key.` }]),
    ...(unrecorded
      ? [{ name: "AI records", state: "warn" as const, detail: `Some AI calls weren't recorded in the last 30 days (latest ${unrecorded.lastAt.slice(0, 10)}). Usage and cost totals may be low.` }]
      : []),
    !cloudReady(cloud, true)
      ? { name: "Cloud apply", state: "ok", detail: "Off. Add the CloudBrowser key in Settings, or use our own browser." }
      : {
          name: "Cloud apply",
          state: cloudMonth.seconds >= cloud.monthlyHours * 3600 * 0.8 || cloudMonth.ownSeconds >= cloud.ownMonthlyHours * 3600 * 0.8 ? "warn" : "ok",
          detail: `${(cloudMonth.seconds / 3600).toFixed(1)} of ${cloud.monthlyHours} CloudBrowser hours and ${(cloudMonth.ownSeconds / 3600).toFixed(1)} of ${cloud.ownMonthlyHours} of our own used this month.${cloud.who === "admins" ? " Admins only." : ""}${cloud.trialEndsAt ? ` Trial ends ${cloud.trialEndsAt}.` : ""}`,
        },
    ageHours === null
      ? { name: "Job refresh", state: "fail", detail: "Jobs have never been loaded." }
      : {
          name: "Job refresh",
          state: ageHours > settings.intervalHours * 2 ? "fail" : "ok",
          detail: `Last refresh ${Math.round(ageHours)} h ago; every ${settings.intervalHours} h expected.`,
        },
    troubled.length
      ? { name: "Job sources", state: "warn", detail: `${troubled.length} to look at: ${troubled.map(s => s.company || s.token).join(", ")}` }
      : { name: "Job sources", state: "ok", detail: `${sources.filter(s => s.enabled).length} on, all answering.` },
    admins > 0
      ? { name: "Admins", state: "ok", detail: `${admins} admin account${admins === 1 ? "" : "s"}.` }
      : { name: "Admins", state: "fail", detail: "No admin account." },
  ];
  return checks;
}
