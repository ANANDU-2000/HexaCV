import { randomUUID } from "crypto";
import { ENV } from "./_core/env";
import {
  getConfigValue,
  getRuntimeConfigSchema,
  listConfigEntries,
} from "./config/runtimeConfig";
import { getStore } from "./store";

export type ModelRoute = {
  id: string;
  stage: string;
  tier: string;
  provider: string;
  model: string;
  rpmLimit: number;
  rpdLimit: number;
  priority: number;
  updatedAt: Date;
  updatedBy: string | null;
};

export type ApiKeyMeta = {
  keyName: string;
  label: string;
  category: "AI & LLM" | "Payments" | "Security & Auth";
  description: string;
  providerUrl: string;
  isConfigured: boolean;
};

export const API_KEYS_SCHEMA: Omit<ApiKeyMeta, "isConfigured">[] = [
  {
    keyName: "OPENROUTER_API_KEY",
    label: "OpenRouter key",
    category: "AI & LLM",
    description: "The one AI provider. The model is set by OPENROUTER_MODEL.",
    providerUrl: "https://openrouter.ai/keys",
  },
  {
    keyName: "RAZORPAY_KEY_ID",
    label: "Razorpay Key ID",
    category: "Payments",
    description: "Razorpay test/live Key ID (primary payments provider).",
    providerUrl: "https://dashboard.razorpay.com/app/keys",
  },
  {
    keyName: "RAZORPAY_KEY_SECRET",
    label: "Razorpay Key Secret",
    category: "Payments",
    description: "Razorpay Key Secret — server only.",
    providerUrl: "https://dashboard.razorpay.com/app/keys",
  },
];

export function getAllApiKeys(): ApiKeyMeta[] {
  const entries = listConfigEntries();
  return API_KEYS_SCHEMA.map((schema) => {
    const found = entries.find(e => e.keyName === schema.keyName);
    return { ...schema, isConfigured: Boolean(found?.isConfigured) };
  });
}

export async function testApiKey(keyName: string): Promise<{ success: boolean; message: string }> {
  // Only listed config keys: never probe arbitrary environment variables by name.
  const schema = getRuntimeConfigSchema(keyName);
  if (!schema) {
    return { success: false, message: "Unknown key." };
  }
  const keyVal = getConfigValue(keyName);
  if (!keyVal || !keyVal.trim()) {
    return { success: false, message: `${keyName} is empty or not configured.` };
  }

  try {
    if (keyName === "OPENROUTER_API_KEY") {
      const base = (getConfigValue("OPENROUTER_API_URL") || ENV.openrouterApiUrl).replace(/\/$/, "");
      const started = Date.now();
      const res = await fetch(`${base}/models`, {
        headers: { Authorization: `Bearer ${keyVal.trim()}` },
        signal: AbortSignal.timeout(10_000),
      });
      const ms = Date.now() - started;
      if (res.ok) {
        return { success: true, message: `OpenRouter verified in ${ms}ms. Models endpoint answered.` };
      }
      return { success: false, message: `OpenRouter returned HTTP ${res.status}. Check the key and balance.` };
    }

    if (keyName === "RAZORPAY_KEY_ID" || keyName === "RAZORPAY_KEY_SECRET") {
      const id = getConfigValue("RAZORPAY_KEY_ID");
      const secret = getConfigValue("RAZORPAY_KEY_SECRET");
      if (!id || !secret) {
        return { success: false, message: "Both Razorpay Key ID and Key Secret are required to test." };
      }
      const auth = Buffer.from(`${id}:${secret}`).toString("base64");
      const started = Date.now();
      const res = await fetch("https://api.razorpay.com/v1/orders?count=1", {
        headers: { Authorization: `Basic ${auth}` },
        signal: AbortSignal.timeout(10_000),
      });
      const ms = Date.now() - started;
      if (res.ok) {
        const mode = id.startsWith("rzp_live_") ? "LIVE" : "TEST";
        return { success: true, message: `Razorpay ${mode} credentials verified in ${ms}ms.` };
      }
      return { success: false, message: `Razorpay returned HTTP ${res.status}. Verify Key ID and Secret.` };
    }

    if (keyName === "RAPIDAPI_KEY") {
      const started = Date.now();
      const res = await fetch("https://jsearch.p.rapidapi.com/search?query=developer+india&num_pages=1", {
        headers: { "x-rapidapi-key": keyVal.trim(), "x-rapidapi-host": "jsearch.p.rapidapi.com" },
        signal: AbortSignal.timeout(10_000),
      });
      const ms = Date.now() - started;
      if (res.ok) return { success: true, message: `RapidAPI JSearch verified in ${ms}ms.` };
      return { success: false, message: `RapidAPI returned HTTP ${res.status}. Check subscription or key.` };
    }

    if (keyName === "GOOGLE_CLIENT_ID" || keyName === "GOOGLE_CLIENT_SECRET" || keyName === "GOOGLE_REDIRECT_URI") {
      const id = getConfigValue("GOOGLE_CLIENT_ID");
      const secret = getConfigValue("GOOGLE_CLIENT_SECRET");
      const uri = getConfigValue("GOOGLE_REDIRECT_URI");
      if (!id || !secret || !uri) {
        return { success: false, message: "Google OAuth needs Client ID, Client Secret, and Redirect URI." };
      }
      return { success: true, message: "All 3 Gmail OAuth values are configured. Test live via Connect Gmail." };
    }

    if (keyName === "OUTLOOK_CLIENT_ID" || keyName === "OUTLOOK_CLIENT_SECRET" || keyName === "OUTLOOK_REDIRECT_URI") {
      const id = getConfigValue("OUTLOOK_CLIENT_ID");
      const secret = getConfigValue("OUTLOOK_CLIENT_SECRET");
      const uri = getConfigValue("OUTLOOK_REDIRECT_URI");
      if (!id || !secret || !uri) {
        return { success: false, message: "Outlook OAuth needs Client ID, Client Secret, and Redirect URI." };
      }
      return { success: true, message: "All 3 Outlook OAuth values are configured." };
    }

    return { success: true, message: `${keyName} is configured. No external ping is available for this field.` };
  } catch (err: any) {
    return { success: false, message: `Connection test failed: ${err.message || String(err)}` };
  }
}

/**
 * Global AI switch. AI_PAUSED=true|1|yes on the server always wins; otherwise
 * the admin's stored choice applies, refreshed at most twice a minute.
 */
const PAUSE_CACHE_MS = 30_000;
let storedPause = { paused: false, at: 0 };

export async function loadAiPause(): Promise<void> {
  if (Date.now() - storedPause.at < PAUSE_CACHE_MS) return;
  const doc = await getStore().get<{ paused?: boolean }>("config", "ai");
  storedPause = { paused: Boolean(doc?.paused), at: Date.now() };
}

export async function setAiPaused(paused: boolean): Promise<void> {
  await getStore().set("config", "ai", { paused });
  storedPause = { paused, at: Date.now() };
}

export function isAiPaused(): boolean {
  const v = (process.env.AI_PAUSED ?? "").trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes" || storedPause.paused;
}

// ==========================================
// B1 — model_routing cache (5 min)
// ==========================================

const MODEL_ROUTING_CACHE_MS = 5 * 60_000;

type ModelRoutingCache = {
  loadedAt: number;
  rows: ModelRoute[];
};

let modelRoutingCache: ModelRoutingCache | null = null;

function buildDefaultSeedRows(): ModelRoute[] {
  const now = new Date();
  const specs = [{ provider: "openrouter", model: ENV.openrouterModel, tier: "cheap", priority: 10 }];

  const stages: Array<{ stage: string; tiers: string[] }> = [
    { stage: "default", tiers: ["cheap", "rewrite", "premium"] },
    { stage: "extract", tiers: ["cheap", "rewrite"] },
    { stage: "target", tiers: ["cheap", "rewrite"] },
    { stage: "rewrite", tiers: ["rewrite", "cheap", "premium"] },
  ];

  const seen = new Set<string>();
  const rows: ModelRoute[] = [];
  for (const stageSpec of stages) {
    for (const s of specs) {
      if (!s.model || !stageSpec.tiers.includes(s.tier)) continue;
      const key = `${stageSpec.stage}::${s.model}`;
      if (seen.has(key)) continue;
      seen.add(key);
      rows.push({
        id: randomUUID(),
        stage: stageSpec.stage,
        tier: s.tier,
        provider: s.provider,
        model: s.model,
        rpmLimit: Number(ENV.aiRpmLimit) || 60,
        rpdLimit: Number(ENV.aiRpdLimit) || 2000,
        priority: s.priority,
        updatedAt: now,
        updatedBy: "system-seed",
      });
    }
  }
  return rows;
}

/** Ensure C1 stage rows exist when DB already has default-only seeds. */
async function ensurePipelineStageRoutingRows(
  existing: ModelRoute[]
): Promise<ModelRoute[]> {
  const needed = ["extract", "target", "rewrite"] as const;
  const missing = needed.filter(
    (st) => !existing.some((r) => r.stage === st)
  );
  if (missing.length === 0) return existing;

  const defaults = existing.filter((r) => r.stage === "default");
  const now = new Date();
  const toInsert: ModelRoute[] = [];
  for (const stage of missing) {
    const allowPremium = stage === "rewrite";
    const source = defaults.filter((r) =>
      allowPremium ? true : r.tier !== "premium" && r.provider !== "openai"
    );
    const pool = source.length > 0 ? source : defaults;
    for (const d of pool) {
      toInsert.push({
        ...d,
        id: randomUUID(),
        stage,
        updatedAt: now,
        updatedBy: "system-c1-seed",
      });
    }
  }

  if (toInsert.length === 0) return existing;

  await saveRoutes(toInsert);
  return [...existing, ...toInsert];
}

/** Defaults still route calls if they cannot be saved. */
async function saveRoutes(rows: ModelRoute[]): Promise<void> {
  try {
    await Promise.all(rows.map(row => getStore().set("modelRouting", row.id, row)));
  } catch (error) {
    console.warn("[model_routing] could not save default routes:", error);
  }
}

async function seedDefaultModelRouting(): Promise<ModelRoute[]> {
  const rows = buildDefaultSeedRows();
  await saveRoutes(rows);
  return rows;
}

async function fetchAllModelRoutingRows(): Promise<ModelRoute[]> {
  try {
    return await getStore().list<ModelRoute>("modelRouting");
  } catch (error) {
    console.warn("[model_routing] read failed, using defaults:", error);
    return [];
  }
}

export function clearModelRoutingCache(): void {
  modelRoutingCache = null;
}

export function getModelRoutingCacheMeta(): {
  loadedAt: number | null;
  rowCount: number;
} {
  return {
    loadedAt: modelRoutingCache?.loadedAt ?? null,
    rowCount: modelRoutingCache?.rows.length ?? 0,
  };
}

/**
 * Load model_routing into memory (≤5 min TTL). Seeds defaults when empty.
 */
export async function ensureModelRoutingLoaded(): Promise<void> {
  const now = Date.now();
  if (
    modelRoutingCache &&
    now - modelRoutingCache.loadedAt < MODEL_ROUTING_CACHE_MS &&
    modelRoutingCache.rows.length > 0
  ) {
    return;
  }

  let rows = await fetchAllModelRoutingRows();
  if (rows.length === 0) {
    rows = await seedDefaultModelRouting();
  } else {
    rows = await ensurePipelineStageRoutingRows(rows);
  }
  modelRoutingCache = { loadedAt: now, rows };
}

/**
 * Ordered unique model ids for a stage (priority ASC).
 * Falls back to stage "default" when stage has no rows.
 */
export function getOrderedModelsForStage(stage: string): string[] {
  const rows = modelRoutingCache?.rows ?? [];
  const target = stage || "default";
  let matched = rows.filter((r) => r.stage === target);
  if (matched.length === 0) {
    matched = rows.filter((r) => r.stage === "default");
  }
  matched = [...matched].sort((a, b) => a.priority - b.priority);
  const out: string[] = [];
  for (const r of matched) {
    if (r.model && !out.includes(r.model)) out.push(r.model);
  }
  return out;
}

export type UpsertModelRouteInput = {
  id?: string;
  stage: string;
  tier: string;
  provider: string;
  model: string;
  rpmLimit: number;
  rpdLimit: number;
  priority: number;
  updatedBy?: string | null;
};

/** Insert or update a model_routing row and invalidate cache. */
export async function upsertModelRoute(
  input: UpsertModelRouteInput
): Promise<ModelRoute> {
  const now = new Date();
  const row: ModelRoute = {
    id: input.id || randomUUID(),
    stage: input.stage,
    tier: input.tier,
    provider: input.provider,
    model: input.model,
    rpmLimit: input.rpmLimit,
    rpdLimit: input.rpdLimit,
    priority: input.priority,
    updatedAt: now,
    updatedBy: input.updatedBy ?? null,
  };

  await getStore().set("modelRouting", row.id, row);

  clearModelRoutingCache();
  return row;
}

/** Snapshot of cached routes (call ensureModelRoutingLoaded first). */
export function getCachedModelRoutingRows(): ModelRoute[] {
  return [...(modelRoutingCache?.rows ?? [])];
}

/**
 * A3 — first cached model_routing row for a model id (lowest priority wins
 * when the same model appears on multiple stages).
 */
export function getModelRoutingRowByModel(
  model: string
): ModelRoute | undefined {
  const key = (model || "").trim();
  if (!key) return undefined;
  const matched = (modelRoutingCache?.rows ?? []).filter((r) => r.model === key);
  if (matched.length === 0) return undefined;
  return [...matched].sort((a, b) => a.priority - b.priority)[0];
}
