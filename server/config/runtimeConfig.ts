/**
 * Dynamic runtime configuration stored in Firestore (AES-256-GCM encrypted for secrets).
 *
 * - Bootstrap-only env vars stay in Secret Manager / .env (FIREBASE_PROJECT_ID,
 *   GOOGLE_APPLICATION_CREDENTIALS / ADC, TOKEN_ENCRYPTION_KEY, NODE_ENV, PORT, HOST,
 *   TRUST_PROXY, DATA_STORE).
 * - Operational API keys, OAuth credentials, models, quotas and toggles are editable
 *   live from Admin → Settings and hot-reload across server requests without a redeploy.
 * - Priority: Firestore override → process.env → schema default.
 * - Secret values are NEVER returned in plaintext from any API.
 */
import { encryptionKey, open, seal } from "../gmail/crypto";
import { getStore } from "../store";

export type ConfigCategory = "AI & LLM" | "Payments" | "Email & OAuth" | "Jobs & Cron" | "Analytics & SEO";

export type ConfigFieldSchema = {
  keyName: string;
  label: string;
  category: ConfigCategory;
  description: string;
  isSecret: boolean;
  inputType: "secret" | "text" | "number" | "boolean" | "url";
  providerUrl?: string;
  defaultValue?: string;
  placeholder?: string;
};

export type ConfigSource = "db" | "env" | "default" | "none";

export type ConfigEntryView = {
  keyName: string;
  label: string;
  category: ConfigCategory;
  description: string;
  isSecret: boolean;
  inputType: ConfigFieldSchema["inputType"];
  providerUrl?: string;
  placeholder?: string;
  isConfigured: boolean;
  source: ConfigSource;
  /** Masked last 4 chars for secrets; never the full value. */
  maskedHint: string | null;
  /** Current effective value ONLY for non-secret settings (never set for secrets). */
  value: string | null;
  updatedAt: string | null;
  updatedBy: string | null;
};

export const CONFIG_SCHEMA: ConfigFieldSchema[] = [
  // AI & LLM
  {
    keyName: "OPENROUTER_API_KEY",
    label: "OpenRouter API Key",
    category: "AI & LLM",
    description: "Primary AI gateway key used for CV parsing, matching, tailoring, and chat.",
    isSecret: true,
    inputType: "secret",
    providerUrl: "https://openrouter.ai/keys",
    placeholder: "sk-or-v1-...",
  },
  {
    keyName: "OPENROUTER_API_URL",
    label: "OpenRouter Base URL",
    category: "AI & LLM",
    description: "API endpoint base URL. Leave default unless using a regional proxy.",
    isSecret: false,
    inputType: "url",
    defaultValue: "https://openrouter.ai/api/v1",
    placeholder: "https://openrouter.ai/api/v1",
  },
  {
    keyName: "OPENROUTER_MODEL",
    label: "Default AI Model",
    category: "AI & LLM",
    description: "Default model ID when no stage-specific route override applies.",
    isSecret: false,
    inputType: "text",
    defaultValue: "deepseek/deepseek-v4.1-flash",
    placeholder: "deepseek/deepseek-v4.1-flash",
  },
  {
    keyName: "AI_FALLBACK_MODELS",
    label: "Fallback Models (comma-separated)",
    category: "AI & LLM",
    description: "Ordered fallback model IDs tried when primary hits rate limits or errors.",
    isSecret: false,
    inputType: "text",
    defaultValue: "",
    placeholder: "google/gemini-3.5-flash-lite,deepseek/deepseek-v4.1-flash",
  },
  {
    keyName: "AI_RPM_LIMIT",
    label: "AI Requests / Minute",
    category: "AI & LLM",
    description: "Soft cap per minute before routing failover kicks in.",
    isSecret: false,
    inputType: "number",
    defaultValue: "60",
  },
  {
    keyName: "AI_RPD_LIMIT",
    label: "AI Requests / Day",
    category: "AI & LLM",
    description: "Soft cap per day per model before failover.",
    isSecret: false,
    inputType: "number",
    defaultValue: "2000",
  },
  {
    keyName: "AI_DAILY_SPEND_CEILING_USD",
    label: "Daily Global Spend Ceiling (USD)",
    category: "AI & LLM",
    description: "At this spend premium models are blocked; at twice this spend all AI calls stop for the day.",
    isSecret: false,
    inputType: "number",
    defaultValue: "5",
  },
  {
    keyName: "AI_QUOTA_GUEST",
    label: "Guest Daily AI Quota",
    category: "AI & LLM",
    description: "Max AI calls per day for signed-out guests.",
    isSecret: false,
    inputType: "number",
    defaultValue: "3",
  },
  {
    keyName: "AI_QUOTA_GUEST_TOTAL",
    label: "All Guests Daily AI Quota",
    category: "AI & LLM",
    description: "Max AI calls per day for all signed-out guests together.",
    isSecret: false,
    inputType: "number",
    defaultValue: "500",
  },
  {
    keyName: "AI_QUOTA_FREE",
    label: "Free Plan Daily AI Quota",
    category: "AI & LLM",
    description: "Max AI calls per day for free accounts.",
    isSecret: false,
    inputType: "number",
    defaultValue: "20",
  },
  {
    keyName: "AI_QUOTA_PAID",
    label: "Paid Plan Daily AI Quota",
    category: "AI & LLM",
    description: "Max AI calls per day for paid plans.",
    isSecret: false,
    inputType: "number",
    defaultValue: "300",
  },
  {
    keyName: "AI_USER_BUDGET_FREE_USD",
    label: "Free User 30-Day AI Budget (USD)",
    category: "AI & LLM",
    description: "Hard 30-day rolling AI spend limit per free user.",
    isSecret: false,
    inputType: "number",
    defaultValue: "0.25",
  },
  {
    keyName: "AI_USER_BUDGET_PAID_USD",
    label: "Paid User 30-Day AI Budget (USD)",
    category: "AI & LLM",
    description: "Hard 30-day rolling AI spend limit per paid user.",
    isSecret: false,
    inputType: "number",
    defaultValue: "4",
  },
  {
    keyName: "AI_PAUSED",
    label: "Pause All AI Calls",
    category: "AI & LLM",
    description: "Emergency kill switch. Blocks all LLM calls immediately without redeploying.",
    isSecret: false,
    inputType: "boolean",
    defaultValue: "false",
  },
  // Payments
  {
    keyName: "RAZORPAY_KEY_ID",
    label: "Razorpay Key ID",
    category: "Payments",
    description: "Test (rzp_test_...) or Live (rzp_live_...) Razorpay key identifier.",
    isSecret: true,
    inputType: "secret",
    providerUrl: "https://dashboard.razorpay.com/app/keys",
    placeholder: "rzp_test_...",
  },
  {
    keyName: "RAZORPAY_KEY_SECRET",
    label: "Razorpay Key Secret",
    category: "Payments",
    description: "Server-only secret used to create orders and verify checkout signatures.",
    isSecret: true,
    inputType: "secret",
    providerUrl: "https://dashboard.razorpay.com/app/keys",
  },
  {
    keyName: "RAZORPAY_WEBHOOK_SECRET",
    label: "Razorpay Webhook Secret",
    category: "Payments",
    description: "HMAC secret verifying incoming Razorpay payment & refund webhooks.",
    isSecret: true,
    inputType: "secret",
    providerUrl: "https://dashboard.razorpay.com/app/webhooks",
  },
  {
    keyName: "RAZORPAY_LIVE",
    label: "Allow Live Razorpay Payments",
    category: "Payments",
    description: "Safety switch. Real money only moves when both live keys and this switch are ON.",
    isSecret: false,
    inputType: "boolean",
    defaultValue: "false",
  },
  // Email & OAuth
  {
    keyName: "GOOGLE_CLIENT_ID",
    label: "Google OAuth Client ID",
    category: "Email & OAuth",
    description: "OAuth 2.0 client ID for user Gmail sending (gmail.send scope only).",
    isSecret: true,
    inputType: "secret",
    providerUrl: "https://console.cloud.google.com/apis/credentials",
  },
  {
    keyName: "GOOGLE_CLIENT_SECRET",
    label: "Google OAuth Client Secret",
    category: "Email & OAuth",
    description: "Server-only Google OAuth secret for token exchange and refresh.",
    isSecret: true,
    inputType: "secret",
    providerUrl: "https://console.cloud.google.com/apis/credentials",
  },
  {
    keyName: "GOOGLE_REDIRECT_URI",
    label: "Google OAuth Redirect URI",
    category: "Email & OAuth",
    description: "Exact callback URL registered in Google Cloud Console.",
    isSecret: false,
    inputType: "url",
    placeholder: "https://hexacv.online/api/gmail/callback",
  },
  {
    keyName: "OUTLOOK_CLIENT_ID",
    label: "Outlook / Entra Client ID",
    category: "Email & OAuth",
    description: "Microsoft Entra ID application ID for Mail.Send sending.",
    isSecret: true,
    inputType: "secret",
    providerUrl: "https://portal.azure.com/",
  },
  {
    keyName: "OUTLOOK_CLIENT_SECRET",
    label: "Outlook / Entra Client Secret",
    category: "Email & OAuth",
    description: "Server-only Entra ID secret for Microsoft Graph token exchange.",
    isSecret: true,
    inputType: "secret",
    providerUrl: "https://portal.azure.com/",
  },
  {
    keyName: "OUTLOOK_REDIRECT_URI",
    label: "Outlook OAuth Redirect URI",
    category: "Email & OAuth",
    description: "Exact callback URL registered in Microsoft Entra ID.",
    isSecret: false,
    inputType: "url",
    placeholder: "https://hexacv.online/api/outlook/callback",
  },
  {
    keyName: "OUTLOOK_TENANT",
    label: "Outlook Entra Tenant",
    category: "Email & OAuth",
    description: "Use 'common' for personal + work Microsoft accounts.",
    isSecret: false,
    inputType: "text",
    defaultValue: "common",
    placeholder: "common",
  },
  // Jobs & Cron
  {
    keyName: "RAPIDAPI_KEY",
    label: "RapidAPI Key (JSearch)",
    category: "Jobs & Cron",
    description: "Optional JSearch aggregator key for broader India listings alongside direct ATS boards.",
    isSecret: true,
    inputType: "secret",
    providerUrl: "https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch",
  },
  {
    keyName: "ADZUNA_APP_ID",
    label: "Adzuna App ID",
    category: "Jobs & Cron",
    description: "Application ID from developer.adzuna.com. Needs the key below too.",
    isSecret: false,
    inputType: "text",
    providerUrl: "https://developer.adzuna.com/",
  },
  {
    keyName: "ADZUNA_APP_KEY",
    label: "Adzuna App Key",
    category: "Jobs & Cron",
    description: "Turns on India job search from Adzuna.",
    isSecret: true,
    inputType: "secret",
    providerUrl: "https://developer.adzuna.com/",
  },
  {
    keyName: "JOOBLE_API_KEY",
    label: "Jooble API Key",
    category: "Jobs & Cron",
    description: "Turns on job search from Jooble. 100 requests a day.",
    isSecret: true,
    inputType: "secret",
    providerUrl: "https://jooble.org/api/about",
  },
  {
    keyName: "CLOUDBROWSER_API_KEY",
    label: "CloudBrowser API Key",
    category: "Jobs & Cron",
    description: "Turns on cloud apply: a cloud browser fills company application forms.",
    isSecret: true,
    inputType: "secret",
    providerUrl: "https://app.cloudbrowser.ai",
  },
  {
    keyName: "CRON_SECRET",
    label: "Scheduler Cron Secret",
    category: "Jobs & Cron",
    description: "Bearer secret required by Cloud Scheduler to trigger /api/jobs/refresh.",
    isSecret: true,
    inputType: "secret",
  },
  // Analytics & SEO
  {
    keyName: "GA_PROPERTY_ID",
    label: "GA4 Property ID",
    category: "Analytics & SEO",
    description: "Numeric Google Analytics 4 Property ID (Admin → Property Settings). Used to display live visitor stats in Admin.",
    isSecret: false,
    inputType: "text",
    providerUrl: "https://analytics.google.com/",
    placeholder: "123456789",
  },
  {
    keyName: "GSC_SITE_URL",
    label: "Search Console Property",
    category: "Analytics & SEO",
    description: "Exact Google Search Console property identifier, e.g. sc-domain:hexacv.online or https://www.hexacv.online/.",
    isSecret: false,
    inputType: "text",
    providerUrl: "https://search.google.com/search-console",
    placeholder: "sc-domain:hexacv.online",
  },
  {
    keyName: "GOOGLE_REPORTING_SA_JSON",
    label: "Google Reporting Service Account JSON",
    category: "Analytics & SEO",
    description: "Encrypted JSON key for a Google service account granted Viewer access in GA4 and Search Console (read-only scopes only).",
    isSecret: true,
    inputType: "secret",
    providerUrl: "https://console.cloud.google.com/iam-admin/serviceaccounts?project=hexacv",
    placeholder: "{\"type\":\"service_account\",...}",
  },
];

const SCHEMA_BY_KEY = new Map(CONFIG_SCHEMA.map(f => [f.keyName, f]));

type StoredSecretEntry = {
  sealed: string;
  last4: string;
  updatedAt: string;
  updatedBy: string;
};

type StoredRuntimeEntry = {
  value: string;
  updatedAt: string;
  updatedBy: string;
};

type SecretsDoc = { entries?: Record<string, StoredSecretEntry> };
type RuntimeDoc = { entries?: Record<string, StoredRuntimeEntry> };

const CACHE_TTL_MS = 30_000;
let cacheLoadedAt = 0;
let cacheStoreRef: unknown = null;
let cachedSecrets: Record<string, StoredSecretEntry> = {};
let cachedRuntime: Record<string, StoredRuntimeEntry> = {};
const decryptedCache = new Map<string, string>();
let inflightLoad: Promise<void> | null = null;

function isPlaceholder(raw: string): boolean {
  const trimmed = raw.trim();
  return !trimmed || trimmed.includes("change_me") || trimmed.includes("...");
}

function secretHint(val: string): string {
  const trimmed = val.trim();
  if (trimmed.length <= 4) return "••••";
  return `••••${trimmed.slice(-4)}`;
}

/** Ensures cache belongs to the active store (important for test resets). */
function syncStoreRef(): void {
  const current = getStore();
  if (cacheStoreRef !== current) {
    cacheStoreRef = current;
    cacheLoadedAt = 0;
    cachedSecrets = {};
    cachedRuntime = {};
    decryptedCache.clear();
  }
}

export function clearRuntimeConfigCache(): void {
  cacheLoadedAt = 0;
  cachedSecrets = {};
  cachedRuntime = {};
  decryptedCache.clear();
}

export function getRuntimeConfigSchema(keyName: string): ConfigFieldSchema | undefined {
  return SCHEMA_BY_KEY.get(keyName);
}

/** Load Firestore config/secrets and config/runtime into memory (30s TTL). */
export async function loadRuntimeConfig(force = false): Promise<void> {
  syncStoreRef();
  if (!force && cacheLoadedAt > 0 && Date.now() - cacheLoadedAt < CACHE_TTL_MS) {
    return;
  }
  if (inflightLoad && !force) return inflightLoad;

  inflightLoad = (async () => {
    try {
      const store = getStore();
      const [secretsDoc, runtimeDoc] = await Promise.all([
        store.get<SecretsDoc>("config", "secrets"),
        store.get<RuntimeDoc>("config", "runtime"),
      ]);
      cachedSecrets = secretsDoc?.entries ?? {};
      cachedRuntime = runtimeDoc?.entries ?? {};
      decryptedCache.clear();
      if (encryptionKey()) {
        for (const [keyName, entry] of Object.entries(cachedSecrets)) {
          if (!entry?.sealed) continue;
          try {
            decryptedCache.set(keyName, open(entry.sealed, `config:${keyName}`));
          } catch {
            // Leave undecryptable entry out so env fallback still works safely.
            console.warn(`[runtimeConfig] could not decrypt ${keyName}; check TOKEN_ENCRYPTION_KEY.`);
          }
        }
      }
      cacheLoadedAt = Date.now();
    } catch (error) {
      console.warn("[runtimeConfig] failed to load Firestore config:", error);
      // Short retry window; do not crash server requests.
      cacheLoadedAt = Date.now() - CACHE_TTL_MS + 5_000;
    } finally {
      inflightLoad = null;
    }
  })();

  return inflightLoad;
}

/**
 * The model key goes wherever this address points, so the admin panel can only
 * name the provider. Another host takes a server environment variable.
 */
function savedValueAllowed(keyName: string, value: string): boolean {
  if (keyName !== "OPENROUTER_API_URL" || !value.trim()) return true;
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return false;
  }
  if (url.protocol === "https:" && url.hostname === "openrouter.ai") return true;
  return process.env.NODE_ENV !== "production" && ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
}

/**
 * Synchronous read of the effective value for any schema key.
 * Priority: Firestore override → process.env → schema default → "".
 */
export function getConfigValue(keyName: string): string {
  syncStoreRef();
  const field = SCHEMA_BY_KEY.get(keyName);
  if (!field) return (process.env[keyName] ?? "").trim();

  if (field.isSecret) {
    const dbVal = decryptedCache.get(keyName);
    if (typeof dbVal === "string" && dbVal.trim().length > 0) return dbVal.trim();
  } else {
    const dbEntry = cachedRuntime[keyName];
    if (dbEntry && typeof dbEntry.value === "string" && savedValueAllowed(keyName, dbEntry.value)) return dbEntry.value.trim();
  }

  const envVal = (process.env[keyName] ?? "").trim();
  if (envVal.length > 0) return envVal;

  return field.defaultValue ?? "";
}

/** Returns numeric value with safe bounds fallback. */
export function getConfigNumber(keyName: string, fallback: number, min = 0): number {
  const raw = Number(getConfigValue(keyName));
  return Number.isFinite(raw) && raw >= min ? raw : fallback;
}

/** Returns boolean value for switch fields. */
export function getConfigBoolean(keyName: string): boolean {
  const raw = getConfigValue(keyName).toLowerCase();
  return raw === "true" || raw === "1" || raw === "yes";
}

/** Returns metadata-only view safe to send to Admin UI (never exposes secrets). */
export function listConfigEntries(): ConfigEntryView[] {
  syncStoreRef();
  return CONFIG_SCHEMA.map(field => {
    const storedSecret = field.isSecret ? cachedSecrets[field.keyName] : undefined;
    const storedRuntime = !field.isSecret ? cachedRuntime[field.keyName] : undefined;
    const envRaw = (process.env[field.keyName] ?? "").trim();
    const hasEnv = !isPlaceholder(envRaw);
    const hasDb = field.isSecret
      ? Boolean(storedSecret?.sealed)
      : storedRuntime !== undefined && storedRuntime.value !== undefined;

    let source: ConfigSource = "none";
    if (hasDb) source = "db";
    else if (hasEnv) source = "env";
    else if (!field.isSecret && field.defaultValue !== undefined && field.defaultValue !== "") {
      source = "default";
    }

    const effective = field.isSecret
      ? (decryptedCache.get(field.keyName) ?? (hasEnv ? envRaw : ""))
      : getConfigValue(field.keyName);

    const isConfigured = field.isSecret ? Boolean(effective && !isPlaceholder(effective)) : source !== "none";

    return {
      keyName: field.keyName,
      label: field.label,
      category: field.category,
      description: field.description,
      isSecret: field.isSecret,
      inputType: field.inputType,
      providerUrl: field.providerUrl,
      placeholder: field.placeholder,
      isConfigured,
      source,
      maskedHint: field.isSecret
        ? hasDb
          ? `••••${storedSecret!.last4}`
          : hasEnv
            ? secretHint(envRaw)
            : null
        : null,
      value: field.isSecret ? null : effective,
      updatedAt: hasDb ? (field.isSecret ? storedSecret!.updatedAt : storedRuntime!.updatedAt) : null,
      updatedBy: hasDb ? (field.isSecret ? storedSecret!.updatedBy : storedRuntime!.updatedBy) : null,
    };
  });
}

/** Save or update a config field in Firestore and refresh memory cache immediately. */
export async function setConfigValue(
  keyName: string,
  rawValue: string,
  updatedBy: string
): Promise<ConfigEntryView> {
  syncStoreRef();
  const field = SCHEMA_BY_KEY.get(keyName);
  if (!field) throw new Error(`Unknown config key: ${keyName}`);

  const trimmed = rawValue.trim();
  const now = new Date().toISOString();
  const store = getStore();

  if (field.isSecret) {
    if (!trimmed) throw new Error("Secret value cannot be empty. Use Reset to remove an override.");
    if (!encryptionKey()) {
      throw new Error("TOKEN_ENCRYPTION_KEY (32 random bytes base64) is required on the server to store encrypted secrets.");
    }
    const sealed = seal(trimmed, `config:${keyName}`);
    const last4 = trimmed.length <= 4 ? "••••" : trimmed.slice(-4);
    const existing = (await store.get<SecretsDoc>("config", "secrets"))?.entries ?? {};
    const next = {
      ...existing,
      [keyName]: { sealed, last4, updatedAt: now, updatedBy },
    };
    await store.set("config", "secrets", { entries: next });
    cachedSecrets = next;
    decryptedCache.set(keyName, trimmed);
    cacheLoadedAt = Date.now();
  } else {
    if (field.inputType === "number") {
      const n = Number(trimmed);
      if (!Number.isFinite(n) || n < 0) throw new Error(`${field.label} must be a non-negative number.`);
    }
    if (field.inputType === "boolean" && !["true", "false"].includes(trimmed.toLowerCase())) {
      throw new Error(`${field.label} must be true or false.`);
    }
    if (field.inputType === "url" && trimmed) {
      let parsed: URL;
      try {
        parsed = new URL(trimmed);
      } catch {
        throw new Error(`${field.label} must be a valid URL.`);
      }
      // Keys and sign-in codes travel to these addresses, so only this machine may be plain http.
      const local = ["localhost", "127.0.0.1", "[::1]"].includes(parsed.hostname);
      if (parsed.protocol !== "https:" && !(parsed.protocol === "http:" && local)) {
        throw new Error(`${field.label} must use https. Of http or https, plain http works only for this computer.`);
      }
      if (!savedValueAllowed(keyName, trimmed)) {
        throw new Error(`${field.label} can only be openrouter.ai here. Set another host in the server environment.`);
      }
    }
    const existing = (await store.get<RuntimeDoc>("config", "runtime"))?.entries ?? {};
    const normalized = field.inputType === "boolean" ? trimmed.toLowerCase() : trimmed;
    const next = {
      ...existing,
      [keyName]: { value: normalized, updatedAt: now, updatedBy },
    };
    await store.set("config", "runtime", { entries: next });
    cachedRuntime = next;
    cacheLoadedAt = Date.now();
  }

  return listConfigEntries().find(e => e.keyName === keyName)!;
}

/** Remove a Firestore override so the key falls back to server env / default. */
export async function clearConfigValue(keyName: string): Promise<ConfigEntryView> {
  syncStoreRef();
  const field = SCHEMA_BY_KEY.get(keyName);
  if (!field) throw new Error(`Unknown config key: ${keyName}`);

  const store = getStore();
  if (field.isSecret) {
    const existing = (await store.get<SecretsDoc>("config", "secrets"))?.entries ?? {};
    const next = { ...existing };
    delete next[keyName];
    await store.set("config", "secrets", { entries: next });
    cachedSecrets = next;
    decryptedCache.delete(keyName);
  } else {
    const existing = (await store.get<RuntimeDoc>("config", "runtime"))?.entries ?? {};
    const next = { ...existing };
    delete next[keyName];
    await store.set("config", "runtime", { entries: next });
    cachedRuntime = next;
  }
  cacheLoadedAt = Date.now();
  return listConfigEntries().find(e => e.keyName === keyName)!;
}

/** Report active encryption & backend status (never exposes key material). */
export function getEncryptionStatus(): { ready: boolean; detail: string } {
  if (encryptionKey()) {
    return { ready: true, detail: "AES-256-GCM master key loaded. Secrets are encrypted before saving to Firestore." };
  }
  return {
    ready: false,
    detail: "TOKEN_ENCRYPTION_KEY is missing or invalid (needs 32 random bytes base64). Set it in host secrets to save API keys in DB.",
  };
}
