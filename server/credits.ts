/**
 * Credits. Each user gets a monthly free allowance, or the allowance of a Pro
 * pass; a ledger holds any extra credits. Counts change in one transaction, so
 * two requests cannot spend the same credit.
 */
import { randomUUID } from "crypto";
import { getPlans, isActivePass, type Pass } from "./billing/plans";
import type { Plans } from "../shared/plans";
import { getStore, type Transaction } from "./store";

export type CreditReason =
  | "signup_free"
  | "purchase"
  | "build_consume"
  | "build_release"
  | "admin_grant";

export type BuildStage =
  | "extract"
  | "target"
  | "rewrite"
  | "validate"
  | "polish"
  | "done"
  | "failed";

export type CreditEntry = {
  id: string;
  userId: string;
  delta: number;
  reason: CreditReason;
  orderId: string | null;
  buildId: string | null;
  idempotencyKey: string;
  createdAt: Date;
};

export type BuildRecord = {
  id: string;
  userId: string;
  resumeId: string | null;
  stage: BuildStage;
  role: string | null;
  region: string | null;
  errorMessage: string | null;
  /** In-flight lock so two parallel calls on the same build cannot share one credit. */
  activeUntil?: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

type Balance = { balance: number };
/** Whether a build currently holds a credit, how often it was charged, and from where. */
type Charge = {
  charged: boolean;
  attempt: number;
  source?: "month" | "pass" | "ledger";
  month?: string;
};
type MonthUsage = { used: number };

type NewEntry = {
  userId: string;
  delta: number;
  reason: CreditReason;
  orderId?: string | null;
  buildId?: string | null;
  idempotencyKey: string;
};

function entryFrom(input: NewEntry): CreditEntry {
  return {
    id: randomUUID(),
    orderId: null,
    buildId: null,
    ...input,
    createdAt: new Date(),
  };
}

export async function getCreditBalance(userId: string): Promise<number> {
  const row = await getStore().get<Balance>("creditBalances", String(userId));
  return row?.balance ?? 0;
}

/**
 * Append once per idempotency key, inside a caller's transaction. It reads
 * before it writes, so call it before the caller's own writes.
 */
export async function appendCreditInTransaction(
  tx: Transaction,
  input: NewEntry
): Promise<{ row: CreditEntry; duplicate: boolean; balance: number }> {
  const key = input.idempotencyKey;
  const existing = await tx.get<CreditEntry>("creditLedger", key);
  const current = await tx.get<Balance>("creditBalances", String(input.userId));
  const balance = current?.balance ?? 0;
  if (existing) return { row: existing, duplicate: true, balance };

  const row = entryFrom(input);
  tx.set("creditLedger", key, row);
  tx.set("creditBalances", String(input.userId), {
    balance: balance + input.delta,
  });
  return { row, duplicate: false, balance: balance + input.delta };
}

export async function appendCredit(input: NewEntry) {
  return getStore().transaction(tx => appendCreditInTransaction(tx, input));
}

/** Grant +1 free credit once per account. */
export async function grantSignupFreeCredit(userId: string): Promise<number> {
  const result = await appendCredit({
    userId,
    delta: 1,
    reason: "signup_free",
    idempotencyKey: `signup_free:${userId}`,
  });
  return result.balance;
}

/** The free allowance resets with the calendar month in India. */
const IST = 5.5 * 60 * 60 * 1000;
const currentMonth = () => new Date(Date.now() + IST).toISOString().slice(0, 7);
const nextMonthStart = () => {
  const now = new Date(Date.now() + IST);
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1) - IST);
};
const monthKey = (userId: string, month: string) => `${userId}_${month}`;
/** This month's free-allowance record for a person. */
export const freeMonth = (userId: string) => ({ month: currentMonth(), id: monthKey(userId, currentMonth()) });

export type Usage = {
  plan: "free" | "pro";
  /** Allowance of the current month or pass, and how much of it is spent. */
  limit: number;
  used: number;
  /** Credits held outside the allowance. */
  extra: number;
  remaining: number;
  /** When the free month resets, or when the pass ends. */
  until: Date;
};

function usageFrom(
  plans: Plans,
  pass: Pass | null,
  month: MonthUsage | null,
  ledger: Balance | null
): Usage {
  const extra = ledger?.balance ?? 0;
  const paid = isActivePass(pass);
  const limit = paid ? pass.credits : plans.free.creditsPerMonth;
  const used = paid ? pass.used : (month?.used ?? 0);
  return {
    plan: paid ? "pro" : "free",
    limit,
    used,
    extra,
    remaining: Math.max(0, limit - used) + extra,
    until: paid ? pass.endDate : nextMonthStart(),
  };
}

export async function getUsage(userId: string): Promise<Usage> {
  const store = getStore();
  const [plans, pass, month, ledger] = await Promise.all([
    getPlans(),
    store.get<Pass>("subscriptions", String(userId)),
    store.get<MonthUsage>("usage", monthKey(userId, currentMonth())),
    store.get<Balance>("creditBalances", String(userId)),
  ]);
  return usageFrom(plans, pass, month, ledger);
}

/**
 * Charge 1 credit for a build, from the allowance before any extra credits. A
 * build that already holds its credit is not charged again; one that was
 * released is. `balance` is what is left afterwards.
 */
export async function consumeBuildCredit(
  userId: string,
  buildId: string
): Promise<{ ok: boolean; balance: number }> {
  const plans = await getPlans();
  const month = currentMonth();
  return getStore().transaction(async tx => {
    const charge = await tx.get<Charge>("creditCharges", buildId);
    const pass = await tx.get<Pass>("subscriptions", String(userId));
    const monthly = await tx.get<MonthUsage>("usage", monthKey(userId, month));
    const ledger = await tx.get<Balance>("creditBalances", String(userId));
    const usage = usageFrom(plans, pass, monthly, ledger);
    if (charge?.charged) return { ok: true, balance: usage.remaining };
    if (usage.remaining < 1) return { ok: false, balance: 0 };

    const attempt = (charge?.attempt ?? 0) + 1;
    let source: Charge["source"] = "ledger";
    if (usage.used < usage.limit) {
      if (isActivePass(pass)) {
        source = "pass";
        tx.set("subscriptions", String(userId), { ...pass, used: pass.used + 1 });
      } else {
        source = "month";
        tx.set("usage", monthKey(userId, month), { used: usage.used + 1 });
      }
    } else {
      const key = `build_consume:${buildId}:${attempt}`;
      tx.set(
        "creditLedger",
        key,
        entryFrom({ userId, delta: -1, reason: "build_consume", buildId, idempotencyKey: key })
      );
      tx.set("creditBalances", String(userId), { balance: usage.extra - 1 });
    }
    tx.set("creditCharges", buildId, { charged: true, attempt, source, month });
    return { ok: true, balance: usage.remaining - 1 };
  });
}

/** Give the credit back, to where it came from, after a failed generation. */
export async function releaseBuildCredit(
  userId: string,
  buildId: string
): Promise<void> {
  await getStore().transaction(async tx => {
    const charge = await tx.get<Charge>("creditCharges", buildId);
    if (!charge?.charged) return;

    if (charge.source === "month" && charge.month) {
      const key = monthKey(userId, charge.month);
      const monthly = await tx.get<MonthUsage>("usage", key);
      tx.set("usage", key, { used: Math.max(0, (monthly?.used ?? 0) - 1) });
    } else if (charge.source === "pass") {
      const pass = await tx.get<Pass>("subscriptions", String(userId));
      if (pass) tx.set("subscriptions", String(userId), { ...pass, used: Math.max(0, pass.used - 1) });
    } else {
      const current = await tx.get<Balance>("creditBalances", String(userId));
      const key = `build_release:${buildId}:${charge.attempt}`;
      tx.set(
        "creditLedger",
        key,
        entryFrom({ userId, delta: 1, reason: "build_release", buildId, idempotencyKey: key })
      );
      tx.set("creditBalances", String(userId), { balance: (current?.balance ?? 0) + 1 });
    }
    tx.set("creditCharges", buildId, { ...charge, charged: false });
  });
}

// ——— Builds (pipeline stage tracking) ———

export async function createBuild(params: {
  userId: string;
  role?: string;
  region?: string;
}): Promise<BuildRecord> {
  const now = new Date();
  const build: BuildRecord = {
    id: randomUUID(),
    userId: params.userId,
    resumeId: null,
    stage: "extract",
    role: params.role ?? null,
    region: params.region ?? null,
    errorMessage: null,
    createdAt: now,
    updatedAt: now,
  };
  await getStore().set("builds", build.id, build);
  return build;
}

export async function claimBuild(
  buildId: string,
  userId: string,
  ttlMs = 3 * 60_000
): Promise<boolean> {
  if (!buildId || buildId.includes("/")) return false;
  return getStore().transaction(async tx => {
    const build = await tx.get<BuildRecord>("builds", buildId);
    if (!build || build.userId !== userId) return false;
    const now = Date.now();
    if (build.activeUntil && build.activeUntil.getTime() > now) return false;
    tx.set("builds", buildId, {
      ...build,
      activeUntil: new Date(now + ttlMs),
      updatedAt: new Date(now),
    });
    return true;
  });
}

export async function updateBuildStage(
  buildId: string,
  stage: BuildStage,
  patch?: { errorMessage?: string | null; resumeId?: string | null }
): Promise<BuildRecord | null> {
  const store = getStore();
  const existing = await store.get<BuildRecord>("builds", buildId);
  if (!existing) return null;
  const finished = stage === "done" || stage === "failed";
  const build: BuildRecord = {
    ...existing,
    ...patch,
    stage,
    ...(finished ? { activeUntil: null } : {}),
    updatedAt: new Date(),
  };
  await store.set("builds", buildId, build);
  return build;
}

export async function getBuild(
  buildId: string,
  userId: string
): Promise<BuildRecord | null> {
  if (!buildId || buildId.includes("/")) return null;
  const build = await getStore().get<BuildRecord>("builds", buildId);
  return build?.userId === userId ? build : null;
}
