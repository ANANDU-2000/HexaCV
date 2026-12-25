/**
 * V6 per-build credit ledger. The balance is kept next to the ledger and both
 * change in one transaction, so two requests cannot spend the same credit.
 */
import { randomUUID } from "crypto";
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
  createdAt: Date;
  updatedAt: Date;
};

type Balance = { balance: number };
/** Whether a build currently holds a credit, and how often it was charged. */
type Charge = { charged: boolean; attempt: number };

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

/**
 * Charge 1 credit for a build. A build that already holds its credit is not
 * charged again; one that was released is.
 */
export async function consumeBuildCredit(
  userId: string,
  buildId: string
): Promise<{ ok: boolean; balance: number }> {
  return getStore().transaction(async tx => {
    const charge = await tx.get<Charge>("creditCharges", buildId);
    const current = await tx.get<Balance>("creditBalances", String(userId));
    const balance = current?.balance ?? 0;
    if (charge?.charged) return { ok: true, balance };
    if (balance < 1) return { ok: false, balance };

    const attempt = (charge?.attempt ?? 0) + 1;
    const key = `build_consume:${buildId}:${attempt}`;
    tx.set(
      "creditLedger",
      key,
      entryFrom({
        userId,
        delta: -1,
        reason: "build_consume",
        buildId,
        idempotencyKey: key,
      })
    );
    tx.set("creditBalances", String(userId), { balance: balance - 1 });
    tx.set("creditCharges", buildId, { charged: true, attempt });
    return { ok: true, balance: balance - 1 };
  });
}

/** Give the credit back after a failed generation. */
export async function releaseBuildCredit(
  userId: string,
  buildId: string
): Promise<number> {
  return getStore().transaction(async tx => {
    const charge = await tx.get<Charge>("creditCharges", buildId);
    const current = await tx.get<Balance>("creditBalances", String(userId));
    const balance = current?.balance ?? 0;
    if (!charge?.charged) return balance;

    const key = `build_release:${buildId}:${charge.attempt}`;
    tx.set(
      "creditLedger",
      key,
      entryFrom({
        userId,
        delta: 1,
        reason: "build_release",
        buildId,
        idempotencyKey: key,
      })
    );
    tx.set("creditBalances", String(userId), { balance: balance + 1 });
    tx.set("creditCharges", buildId, { ...charge, charged: false });
    return balance + 1;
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

export async function updateBuildStage(
  buildId: string,
  stage: BuildStage,
  patch?: { errorMessage?: string | null; resumeId?: string | null }
): Promise<BuildRecord | null> {
  const store = getStore();
  const existing = await store.get<BuildRecord>("builds", buildId);
  if (!existing) return null;
  const build: BuildRecord = {
    ...existing,
    ...patch,
    stage,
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
