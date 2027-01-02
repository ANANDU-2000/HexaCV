import { LimitError } from "./_core/limitError";
import { assertEmailConfirmed } from "./account/emailCheck";
import { createHash, randomUUID } from "crypto";
import { hideContacts } from "./ai/privacy";
import { ENV } from "./_core/env";
import { getConfigNumber, getConfigValue } from "./config/runtimeConfig";
import { invokeLLM, type InvokeParams, type InvokeResult } from "./_core/llm";
import {
  ensureModelRoutingLoaded,
  getOrderedModelsForStage,
  getCachedModelRoutingRows,
  getModelRoutingRowByModel,
  isAiPaused,
} from "./apiKeyManager";
import { getStore } from "./store";
import type {
  AiPlanTier,
  AiQuotaConfig,
  AiQuotaStatus,
} from "@shared/types";

export type UsageLogInput = {
  stage: string;
  provider: string;
  model: string;
  userId?: string | null;
  tokensIn: number;
  tokensOut: number;
  costUsd: number;
  latencyMs: number;
  status: "success" | "error";
  applicationId?: string | null;
};

export type TrackedInvokeOptions = {
  userId?: string | null;
  /** The application this call was made for, so its cost can be added up. */
  applicationId?: string;
  planTier?: AiPlanTier;
  guestKey?: string;
  /** Give up and cancel the request after this many ms. Defaults to DEFAULT_TIMEOUT_MS. */
  timeoutMs?: number;
};

/** Shorter than the function's 120s limit, so a failed call can still be refunded. */
const DEFAULT_TIMEOUT_MS = 60_000;

/** In-memory call timestamps per model (A3 RPM/RPD). */
const callTimestampsByModel = new Map<string, number[]>();

/** A4 circuit breaker state per model. */
export type CircuitState = {
  consecutiveRealErrors: number;
  openUntilMs: number | null;
};

const circuitsByModel = new Map<string, CircuitState>();

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 24 * 60 * 60_000;
const CIRCUIT_OPEN_MS = 5 * 60_000;
const CIRCUIT_TRIP_AFTER = 3;

function getOrCreateCircuit(model: string): CircuitState {
  const key = model || "default";
  let state = circuitsByModel.get(key);
  if (!state) {
    state = { consecutiveRealErrors: 0, openUntilMs: null };
    circuitsByModel.set(key, state);
  }
  return state;
}

/** True if circuit is open (skip this model in A3 chain). */
export function isCircuitOpen(model: string): boolean {
  const state = circuitsByModel.get(model || "default");
  if (!state?.openUntilMs) return false;
  if (Date.now() >= state.openUntilMs) {
    state.openUntilMs = null;
    state.consecutiveRealErrors = 0;
    return false;
  }
  return true;
}

/**
 * Rate-limits (429) do not trip. Timeouts, 5xx, network, malformed JSON do.
 */
export function isCircuitTrippingError(error: unknown): boolean {
  const msg = (
    error instanceof Error ? error.message : String(error ?? "")
  ).toLowerCase();
  if (!msg) return true;
  if (/\b(402|429)\b/.test(msg) || msg.includes("rate limit") || msg.includes("rate-limit") || msg.includes("payment required")) {
    return false;
  }
  if (
    msg.includes("timeout") ||
    msg.includes("etimedout") ||
    msg.includes("econnreset") ||
    msg.includes("econnrefused") ||
    msg.includes("fetch failed") ||
    msg.includes("network") ||
    msg.includes("500") ||
    msg.includes("502") ||
    msg.includes("503") ||
    msg.includes("504") ||
    msg.includes("malformed") ||
    msg.includes("unexpected token") ||
    msg.includes("json parse") ||
    msg.includes("failed to parse") ||
    msg.includes("syntaxerror")
  ) {
    return true;
  }
  // Default: treat unknown provider failures as real errors (trip).
  return true;
}

/** Record a real (non-429) failure; open circuit after 3 consecutive. */
export function recordModelRealError(model: string): void {
  const state = getOrCreateCircuit(model);
  state.consecutiveRealErrors += 1;
  if (state.consecutiveRealErrors >= CIRCUIT_TRIP_AFTER) {
    state.openUntilMs = Date.now() + CIRCUIT_OPEN_MS;
    console.warn(
      `[usageTracker] A4 circuit_open for model "${model || "default"}" until ${new Date(state.openUntilMs).toISOString()}`
    );
  }
}

/** Clear streak / open state after a successful call. */
export function resetModelCircuit(model: string): void {
  const key = model || "default";
  circuitsByModel.set(key, { consecutiveRealErrors: 0, openUntilMs: null });
}

export function getCircuitState(model: string): CircuitState {
  const state = circuitsByModel.get(model || "default");
  return state
    ? { ...state }
    : { consecutiveRealErrors: 0, openUntilMs: null };
}

export function resetCircuitsForTests(): void {
  circuitsByModel.clear();
}


export function getRpmLimit(): number {
  const n = getConfigNumber("AI_RPM_LIMIT", 60, 1);
  return n > 0 ? n : 60;
}

export function getRpdLimit(): number {
  const n = getConfigNumber("AI_RPD_LIMIT", 2000, 1);
  return n > 0 ? n : 2000;
}

// ==========================================
// B3 — spend ceiling + plan quotas
// ==========================================

export function getAiQuotaConfig(): AiQuotaConfig {
  return {
    guestDailyCalls: getConfigNumber("AI_QUOTA_GUEST", 3, 0),
    freeDailyCalls: getConfigNumber("AI_QUOTA_FREE", 20, 0),
    paidDailyCalls: getConfigNumber("AI_QUOTA_PAID", 300, 0),
    dailySpendCeilingUsd: getConfigNumber("AI_DAILY_SPEND_CEILING_USD", 5, 0),
  };
}

function utcStartOfDay(now = Date.now()): Date {
  const d = new Date(now);
  d.setUTCHours(0, 0, 0, 0);
  return d;
}

function resolvePlanTier(opts?: TrackedInvokeOptions): AiPlanTier {
  if (opts?.planTier) return opts.planTier;
  if (opts?.userId != null) return "free";
  return "guest";
}

function quotaLimitForTier(tier: AiPlanTier, config: AiQuotaConfig): number {
  if (tier === "guest") return config.guestDailyCalls;
  if (tier === "paid") return config.paidDailyCalls;
  return config.freeDailyCalls;
}

export function isPremiumModel(model: string): boolean {
  const m = (model || "").toLowerCase();
  if (m.startsWith("gpt-")) return true;
  const rows = getCachedModelRoutingRows();
  const row = rows.find((r) => r.model === model);
  if (row?.tier === "premium") return true;
  if (row?.provider === "openai") return true;
  return false;
}

/** Running totals for one UTC day, so quota checks stay one read. */
type DayTotals = {
  calls: number;
  spendUsd: number;
  spendByModel: Record<string, number>;
};

function dayKey(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

async function getDayTotals(): Promise<DayTotals> {
  return (
    (await getStore().get<DayTotals>("aiDaily", dayKey())) ?? {
      calls: 0,
      spendUsd: 0,
      spendByModel: {},
    }
  );
}

export async function getGlobalSpendUsdToday(): Promise<number> {
  return (await getDayTotals()).spendUsd;
}

async function countUserCallsToday(userId: string): Promise<number> {
  return getStore().count("aiUsage", [
    ["day", "==", dayKey()],
    ["userId", "==", userId],
  ]);
}

/** Guests are counted in the database, so a restart or a second server keeps the count. The address is hashed. */
const GUESTS = "aiGuests";
const guestDoc = (guestKey: string) =>
  createHash("sha256").update(`${guestKey}|${dayKey()}`).digest("hex");

async function countGuestCallsToday(guestKey: string): Promise<number> {
  return (await getStore().get<{ calls: number }>(GUESTS, guestDoc(guestKey)))?.calls ?? 0;
}

/** All guests together. A forged address makes a new guest, but not a new total. */
const guestTotalDoc = () => `total_${dayKey()}`;

/** Takes one of today's calls before the model runs, so parallel requests can't pass either limit. */
async function takeGuestCall(guestKey: string, limit: number): Promise<boolean> {
  const id = guestDoc(guestKey);
  const totalLimit = getConfigNumber("AI_QUOTA_GUEST_TOTAL", 500, 0);
  return getStore().transaction(async tx => {
    const calls = (await tx.get<{ calls: number }>(GUESTS, id))?.calls ?? 0;
    const total = (await tx.get<{ calls: number }>(GUESTS, guestTotalDoc()))?.calls ?? 0;
    if (calls >= limit || total >= totalLimit) return false;
    tx.set(GUESTS, id, { calls: calls + 1 });
    tx.set(GUESTS, guestTotalDoc(), { calls: total + 1 });
    return true;
  });
}

async function returnGuestCall(guestKey: string): Promise<void> {
  const id = guestDoc(guestKey);
  await getStore().transaction(async tx => {
    const calls = (await tx.get<{ calls: number }>(GUESTS, id))?.calls ?? 0;
    const total = (await tx.get<{ calls: number }>(GUESTS, guestTotalDoc()))?.calls ?? 0;
    tx.set(GUESTS, id, { calls: Math.max(0, calls - 1) });
    tx.set(GUESTS, guestTotalDoc(), { calls: Math.max(0, total - 1) });
  });
}

/** Each person's spend by day, so a 30-day total is one read. */
type UserSpend = { userId: string; days: Record<string, number> };
const BUDGET_DAYS = 30;

const recentDays = (days: Record<string, number>, now: Date) => {
  const first = dayKey(new Date(now.getTime() - (BUDGET_DAYS - 1) * MS_PER_DAY));
  return Object.fromEntries(Object.entries(days).filter(([day]) => day >= first));
};

export async function userSpendUsd(userId: string, now = new Date()): Promise<number> {
  const saved = await getStore().get<UserSpend>("aiUserSpend", userId);
  return Object.values(recentDays(saved?.days ?? {}, now)).reduce((sum, usd) => sum + usd, 0);
}

export const AI_BUDGET_MESSAGE = "You've used your AI allowance for the last 30 days. It frees up as older use drops off.";

/** True when this person's AI calls have cost as much as their plan allows. */
export async function aiBudgetSpent(userId: string, paid: boolean): Promise<boolean> {
  const budget = paid
    ? getConfigNumber("AI_USER_BUDGET_PAID_USD", 4, 0)
    : getConfigNumber("AI_USER_BUDGET_FREE_USD", 0.25, 0);
  return (await userSpendUsd(userId)) >= budget;
}

export async function getAiQuotaStatus(
  opts?: TrackedInvokeOptions
): Promise<AiQuotaStatus> {
  const config = getAiQuotaConfig();
  const planTier = resolvePlanTier(opts);
  const limit = quotaLimitForTier(planTier, config);
  let usedToday = 0;
  if (planTier === "guest") {
    usedToday = await countGuestCallsToday(opts?.guestKey || "anonymous");
  } else if (opts?.userId != null) {
    usedToday = await countUserCallsToday(opts.userId);
  }
  const globalSpendUsdToday = await getGlobalSpendUsdToday();
  return {
    planTier,
    usedToday,
    limit,
    remaining: Math.max(0, limit - usedToday),
    globalSpendUsdToday,
    globalSpendCeilingUsd: config.dailySpendCeilingUsd,
    premiumBlockedBySpend: globalSpendUsdToday >= config.dailySpendCeilingUsd,
  };
}

/** Days are counted in UTC, and midnight there is 5:30 am in India. */
export const AI_DAY_MESSAGE = "Today's AI limit is used up. It starts again at 5:30 am India time.";

/** Why no AI call can be made for this person right now, or null. */
export async function aiStopReason(userId: string, paid: boolean): Promise<string | null> {
  if (await aiBudgetSpent(userId, paid)) return AI_BUDGET_MESSAGE;
  const { remaining } = await getAiQuotaStatus({ userId, planTier: paid ? "paid" : "free" });
  return remaining > 0 ? null : AI_DAY_MESSAGE;
}

export async function assertQuotaAllowed(
  opts?: TrackedInvokeOptions
): Promise<AiQuotaStatus> {
  await assertEmailConfirmed(opts?.userId);
  const status = await getAiQuotaStatus(opts);
  // Past the ceiling only cheaper models run; at twice the ceiling nothing does.
  const ceiling = status.globalSpendCeilingUsd;
  if (ceiling > 0 && status.globalSpendUsdToday >= ceiling * 2) {
    throw new LimitError(AI_DAY_MESSAGE);
  }
  if (status.usedToday >= status.limit) {
    throw new LimitError(AI_DAY_MESSAGE);
  }
  if (opts?.userId != null && status.planTier !== "guest" && (await aiBudgetSpent(opts.userId, status.planTier === "paid"))) {
    throw new LimitError(AI_BUDGET_MESSAGE);
  }
  return status;
}

/** Ordered fallback models: B1 model_routing cache, else ENV / AI_FALLBACK_MODELS. */
export function getFallbackModels(
  stage?: string,
  options?: { cheapOnly?: boolean }
): string[] {
  let fromRouting = getOrderedModelsForStage(stage || "default");
  if (options?.cheapOnly) {
    const rows = getCachedModelRoutingRows();
    const allowed = new Set(
      rows
        .filter((r) => r.tier !== "premium" && r.provider !== "openai")
        .map((r) => r.model)
        .filter((m) => !isPremiumModel(m))
    );
    fromRouting = fromRouting.filter(
      (m) => allowed.has(m) || !isPremiumModel(m)
    );
    // Prefer non-premium even if routing empty of tier metadata
    fromRouting = fromRouting.filter((m) => !isPremiumModel(m));
  }
  if (fromRouting.length > 0) return fromRouting;

  const fromEnv = getConfigValue("AI_FALLBACK_MODELS")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const envList = options?.cheapOnly
    ? fromEnv.filter((m) => !isPremiumModel(m))
    : fromEnv;
  if (envList.length > 0) return envList;

  const fallbackDefault = getConfigValue("OPENROUTER_MODEL") || ENV.openrouterModel;
  return options?.cheapOnly && isPremiumModel(fallbackDefault) ? [] : [fallbackDefault];
}

function pruneAndCount(model: string, windowMs: number, now: number): number {
  const key = model || "default";
  const list = callTimestampsByModel.get(key) ?? [];
  const kept = list.filter((t) => now - t < windowMs);
  callTimestampsByModel.set(key, kept);
  return kept.length;
}

export function getModelRpm(model: string): number {
  return pruneAndCount(model, MS_PER_MINUTE, Date.now());
}

export function getModelRpd(model: string): number {
  return pruneAndCount(model, MS_PER_DAY, Date.now());
}

function resolvePositiveLimit(
  value: number | null | undefined,
  fallback: number
): number {
  return value != null && Number.isFinite(value) && value > 0 ? value : fallback;
}

/**
 * True when at/above 80% RPM or 90% RPD (pre-emptive failover).
 * Prefer per-row model_routing limits; ENV only when row limits are nullish.
 */
export function isModelNearLimit(
  model: string,
  limits?: { rpmLimit?: number | null; rpdLimit?: number | null } | null
): boolean {
  const rpmLimit = resolvePositiveLimit(limits?.rpmLimit, getRpmLimit());
  const rpdLimit = resolvePositiveLimit(limits?.rpdLimit, getRpdLimit());
  const rpm = getModelRpm(model);
  const rpd = getModelRpd(model);
  return rpm >= rpmLimit * 0.8 || rpd >= rpdLimit * 0.9;
}

export function recordModelCall(model: string): void {
  const key = model || "default";
  const now = Date.now();
  const list = callTimestampsByModel.get(key) ?? [];
  list.push(now);
  callTimestampsByModel.set(
    key,
    list.filter((t) => now - t < MS_PER_DAY)
  );
}

/**
 * Pick first model in chain that is under RPM/RPD and not circuit_open.
 * Starts with requested model (if any), then ordered fallback list for stage.
 */
export function selectModelForCall(
  requested?: string,
  stage?: string,
  options?: { cheapOnly?: boolean }
): string {
  const chain = getFallbackModels(stage, options);
  const ordered: string[] = [];
  if (requested && requested !== "default") {
    if (!options?.cheapOnly || !isPremiumModel(requested)) {
      ordered.push(requested);
    }
  }
  for (const m of chain) {
    if (!ordered.includes(m)) ordered.push(m);
  }
  if (ordered.length === 0) {
    ordered.push(requested || "default");
  }

  for (const model of ordered) {
    if (options?.cheapOnly && isPremiumModel(model)) continue;
    if (isCircuitOpen(model)) continue;
    const row = getModelRoutingRowByModel(model);
    if (!isModelNearLimit(model, row)) {
      return model;
    }
  }

  throw new Error(
    options?.cheapOnly
      ? "AI budget ceiling reached and no non-premium models are available. Please try again tomorrow."
      : "AI capacity temporarily exceeded. Please try again shortly."
  );
}

/** Test helper: clear in-memory RPM/RPD counters. */
export function resetUsageCountersForTests(): void {
  callTimestampsByModel.clear();
}

function inferProvider(model: string): string {
  const m = model.toLowerCase();
  if (m.startsWith("gpt-") || m.includes("openai")) return "openai";
  if (m.includes("gemini") || m.includes("gemma")) return "gemini";
  if (m.includes("llama") || m.includes("mixtral") || m.includes("groq")) return "groq";
  if (m.includes("glm") || m.includes("opencode")) return "opencode";
  if (m.includes("claude")) return "anthropic";
  if (m.includes("bynara")) return "bynara";
  if (m.includes("tokenrouter") || m.includes("z-ai")) return "tokenrouter";
  if (m.includes("openrouter") || m.includes("/")) return "openrouter";
  return "failover";
}

/** Approximate USD for known paid models; free / unknown → 0. */
export function estimateCostUsd(
  model: string,
  tokensIn: number,
  tokensOut: number
): number {
  const m = model.toLowerCase();
  let inPerM = 0;
  let outPerM = 0;
  if (m.includes("gpt-4o-mini")) {
    inPerM = 0.15;
    outPerM = 0.6;
  } else if (m.includes("gpt-4o")) {
    inPerM = 2.5;
    outPerM = 10;
  } else if (m.startsWith("gpt-")) {
    inPerM = 0.15;
    outPerM = 0.6;
  } else if (m) {
    // Used only when OpenRouter reports no cost. The highest listed DeepSeek V4.1
    // Flash rates (Dec 2026), so budgets are never under-counted.
    inPerM = 0.58;
    outPerM = 2.4;
  }
  return (tokensIn / 1_000_000) * inPerM + (tokensOut / 1_000_000) * outPerM;
}

/**
 * Persist one AI call row. Never throws to the caller — logging must
 * not break resume generation.
 */
export async function logUsage(
  entry: UsageLogInput,
  options?: { countTowardLimits?: boolean }
): Promise<void> {
  if (options?.countTowardLimits !== false) {
    recordModelCall(entry.model);
  }

  const row = {
    id: randomUUID(),
    stage: entry.stage,
    provider: entry.provider,
    model: entry.model,
    userId: entry.userId ?? null,
    tokensIn: entry.tokensIn,
    tokensOut: entry.tokensOut,
    costUsd: entry.costUsd.toFixed(6),
    latencyMs: entry.latencyMs,
    status: entry.status,
    applicationId: entry.applicationId ?? null,
    createdAt: new Date(),
  };

  try {
    const day = dayKey(row.createdAt);
    await getStore().transaction(async tx => {
      const totals = await tx.get<DayTotals>("aiDaily", day);
      // Every read comes before the first write, as Firestore requires.
      const payer = row.userId && entry.costUsd > 0 ? row.userId : null;
      const spent = payer ? await tx.get<UserSpend>("aiUserSpend", payer) : null;
      if (payer) {
        const days = recentDays(spent?.days ?? {}, row.createdAt);
        days[day] = (days[day] ?? 0) + entry.costUsd;
        tx.set("aiUserSpend", payer, { userId: payer, days });
      }
      const spendByModel = { ...(totals?.spendByModel ?? {}) };
      // Model ids contain "/" and ".", so they are kept as map keys.
      spendByModel[row.model] = (spendByModel[row.model] ?? 0) + entry.costUsd;
      tx.set("aiUsage", row.id, { ...row, day });
      tx.set("aiDaily", day, {
        calls: (totals?.calls ?? 0) + 1,
        spendUsd: (totals?.spendUsd ?? 0) + entry.costUsd,
        spendByModel,
      });
    });
  } catch (error) {
    console.warn("[usageTracker] failed to record AI usage:", error);
    await noteUnrecorded();
  }
}

/** Calls that ran but were not recorded, so totals read low. */
export type Unrecorded = { count: number; lastAt: string };

async function noteUnrecorded(): Promise<void> {
  try {
    const store = getStore();
    const seen = await store.get<Unrecorded>("config", "usageGaps");
    await store.set("config", "usageGaps", { count: (seen?.count ?? 0) + 1, lastAt: new Date().toISOString() });
  } catch (error) {
    // The database is likely down; the log line above is all there is.
    console.warn("[usageTracker] could not note the missing record:", error);
  }
}

/** Null unless a record was lost in the last `days` days. */
export async function unrecordedCalls(days: number): Promise<Unrecorded | null> {
  const seen = await getStore().get<Unrecorded>("config", "usageGaps");
  return seen && Date.now() - Date.parse(seen.lastAt) < days * 24 * 60 * 60 * 1000 ? seen : null;
}

/**
 * Wrap invokeLLM: B3 quotas/spend + B1 routes + A3/A4 + usage_logs.
 */
/** Long thinking makes short writing jobs time out. Gemini requires some, so it gets the least useful amount. */
const defaultReasoning = (model: string) =>
  model.startsWith("deepseek/") ? { enabled: false } : model.startsWith("google/") ? { effort: "low" } : undefined;

export async function trackedInvokeLLM(
  stage: string,
  params: InvokeParams,
  opts?: TrackedInvokeOptions
): Promise<InvokeResult> {
  const started = Date.now();
  await ensureModelRoutingLoaded();

  let quotaStatus: AiQuotaStatus;
  try {
    quotaStatus = await assertQuotaAllowed(opts);
  } catch (error) {
    await logUsage(
      {
        stage,
        provider: "none",
        model: params.model || "default",
        userId: opts?.userId,
        tokensIn: 0,
        tokensOut: 0,
        costUsd: 0,
        latencyMs: Date.now() - started,
        status: "error",
      },
      { countTowardLimits: false }
    );
    throw error;
  }

  const cheapOnly = quotaStatus.premiumBlockedBySpend;

  let selectedModel: string;
  try {
    selectedModel = selectModelForCall(params.model, stage, { cheapOnly });
  } catch (error) {
    await logUsage(
      {
        stage,
        provider: "none",
        model: params.model || "default",
        userId: opts?.userId,
        tokensIn: 0,
        tokensOut: 0,
        costUsd: 0,
        latencyMs: Date.now() - started,
        status: "error",
      },
      { countTowardLimits: false }
    );
    throw error;
  }

  if (selectedModel !== (params.model || "default") || cheapOnly) {
    console.info(
      `[usageTracker] B3/B1/A3/A4: using model "${selectedModel}" (stage "${stage}", cheapOnly=${cheapOnly}, requested "${params.model || "default"}")`
    );
  }

  const guest = resolvePlanTier(opts) === "guest" ? opts?.guestKey || "anonymous" : null;
  if (guest && !(await takeGuestCall(guest, quotaStatus.limit))) throw new LimitError(AI_DAY_MESSAGE);

  const contacts = hideContacts(params.messages);
  const invokeParams: InvokeParams = {
    ...params,
    messages: contacts.messages,
    model: selectedModel,
    reasoning: params.reasoning ?? defaultReasoning(selectedModel),
  };
  const timeoutMs = opts?.timeoutMs || DEFAULT_TIMEOUT_MS;
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const result = await Promise.race([
      invokeLLM({ ...invokeParams, signal: controller.signal }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          reject(new Error(`LLM call timed out after ${timeoutMs}ms (stage "${stage}")`));
          controller.abort();
        }, timeoutMs);
      }),
    ]).finally(() => clearTimeout(timer));
    const model = result.model || selectedModel;
    const tokensIn = result.usage?.prompt_tokens ?? 0;
    const tokensOut = result.usage?.completion_tokens ?? 0;
    resetModelCircuit(selectedModel);
    if (model !== selectedModel) {
      resetModelCircuit(model);
    }
    await logUsage({
      stage,
      provider: inferProvider(model),
      model,
      userId: opts?.userId,
      tokensIn,
      tokensOut,
      // OpenRouter reports what it charged; the table is only for providers that don't.
      costUsd: result.usage?.cost ?? estimateCostUsd(model, tokensIn, tokensOut),
      latencyMs: Date.now() - started,
      status: "success",
      applicationId: opts?.applicationId,
    });
    return contacts.restore(result);
  } catch (error) {
    // A call that failed doesn't use up a guest's allowance.
    if (guest) await returnGuestCall(guest);
    if (isCircuitTrippingError(error)) {
      recordModelRealError(selectedModel);
    }
    await logUsage({
      stage,
      provider: inferProvider(selectedModel),
      model: selectedModel,
      userId: opts?.userId,
      tokensIn: 0,
      tokensOut: 0,
      costUsd: 0,
      latencyMs: Date.now() - started,
      status: "error",
    });
    throw error;
  }
}

export type AdminUsageModelRow = {
  model: string;
  provider: string;
  rpm: number;
  rpd: number;
  rpmLimit: number;
  rpdLimit: number;
  circuitOpen: boolean;
  openUntilMs: number | null;
  spendUsdToday: string;
};

export type AdminUsageStats = {
  aiPaused: boolean;
  routes: ReturnType<typeof getCachedModelRoutingRows>;
  models: AdminUsageModelRow[];
  totals: { callsToday: number; spendUsdToday: string };
};

/** Live admin panel payload — no static/mock numbers. */
export async function buildAdminUsageStats(): Promise<AdminUsageStats> {
  await ensureModelRoutingLoaded();
  const routes = getCachedModelRoutingRows().sort(
    (a, b) => a.priority - b.priority
  );

  const totals = await getDayTotals();
  const spendByModel = new Map(Object.entries(totals.spendByModel));
  const spendUsdToday = totals.spendUsd;

  const defaultRpm = getRpmLimit();
  const defaultRpd = getRpdLimit();
  const seen = new Set<string>();
  const models: AdminUsageModelRow[] = [];

  for (const r of routes) {
    if (seen.has(r.model)) continue;
    seen.add(r.model);
    const circuit = getCircuitState(r.model);
    models.push({
      model: r.model,
      provider: r.provider,
      rpm: getModelRpm(r.model),
      rpd: getModelRpd(r.model),
      rpmLimit: r.rpmLimit,
      rpdLimit: r.rpdLimit,
      circuitOpen: isCircuitOpen(r.model),
      openUntilMs: circuit.openUntilMs,
      spendUsdToday: (spendByModel.get(r.model) || 0).toFixed(6),
    });
  }

  for (const [model, spend] of Array.from(spendByModel.entries())) {
    if (seen.has(model)) continue;
    seen.add(model);
    const circuit = getCircuitState(model);
    models.push({
      model,
      provider: "unknown",
      rpm: getModelRpm(model),
      rpd: getModelRpd(model),
      rpmLimit: defaultRpm,
      rpdLimit: defaultRpd,
      circuitOpen: isCircuitOpen(model),
      openUntilMs: circuit.openUntilMs,
      spendUsdToday: spend.toFixed(6),
    });
  }

  return {
    aiPaused: isAiPaused(),
    routes,
    models,
    totals: {
      callsToday: totals.calls,
      spendUsdToday: spendUsdToday.toFixed(6),
    },
  };
}
