/**
 * A person's right to a copy of their data and to have it deleted. Every
 * collection that stores something about a user is listed here; add new ones.
 */
import { MESSAGES_PER_CREDIT } from "@shared/career";
import { chatChargeId } from "../career/assistant";
import { listCvFiles, removeCvFile } from "../cv/originals";
import { disconnect as disconnectGmail, getConnection } from "../gmail/connection";
import { getStore } from "../store";

type Row = Record<string, unknown>;

/** Collections queried by `userId`, with how to find each record's document id. */
export const OWNED: Array<[collection: string, docId: (row: Row, userId: string) => string]> = [
  ["resumes", row => row.id as string],
  ["cvWritings", row => row.id as string],
  ["resumeHistory", row => row.id as string],
  ["applications", row => row.id as string],
  ["roleSummaries", row => row.id as string],
  ["cvFiles", row => row.id as string],
  ["automationQueue", row => row.id as string],
  ["automationLog", row => row.id as string],
  ["sendCharges", row => row.itemId as string],
  ["hiringPosts", row => row.id as string],
  ["confirmedContacts", row => row.id as string],
  ["jobPicks", row => row.id as string],
  ["cloudApplications", row => row.id as string],
  ["cloudShots", row => row.id as string],
  ["cloudJobs", row => row.id as string],
  ["savedJobs", (row, userId) => `${userId}_${row.jobId}`],
  ["jobDescriptions", row => row.id as string],
  ["supportTickets", row => row.id as string],
  ["cloudBackups", row => row.id as string],
  ["builds", row => row.id as string],
  ["creditLedger", row => row.idempotencyKey as string],
  ["resumeEvaluations", row => row.id as string],
  ["conversations", row => row.id as string],
  ["interviews", row => row.id as string],
  ["roadmaps", row => row.id as string],
];

/** Documents whose id is the user id. */
export const KEYED = ["users", "careerProfiles", "subscriptions", "creditBalances", "chatCounters", "automationRules", "aiUserSpend", "cloudPeople", "voiceCounters"];

const mine = (collection: string, userId: string, field = "userId") =>
  getStore().list<Row>(collection, { where: [[field, "==", userId]] });

/** The free allowance is one document per month since the account was made. */
function usageIds(userId: string, since: Date, now = new Date()): string[] {
  const ids: string[] = [];
  const month = new Date(Date.UTC(since.getUTCFullYear(), since.getUTCMonth(), 1));
  // One month past today, for the India time zone at a month's end.
  const last = Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1);
  while (month.getTime() <= last) {
    ids.push(`${userId}_${month.toISOString().slice(0, 7)}`);
    month.setUTCMonth(month.getUTCMonth() + 1);
  }
  return ids;
}

export async function exportAccount(userId: string) {
  const store = getStore();
  const [profile, careerProfile, plan, creditBalance] = await Promise.all(
    KEYED.map(collection => store.get<Row>(collection, userId))
  );
  const owned = await Promise.all(
    OWNED.map(async ([collection]) => [collection, await mine(collection, userId)] as const)
  );
  const cloudApply = await store.get<Row>("cloudPeople", userId);
  const [payments, autoApplyRules, assistantUsage, aiSpend, gmail] = await Promise.all([
    mine("paymentOrders", userId),
    store.get<Row>("automationRules", userId),
    store.get<Row>("chatCounters", userId),
    store.get<Row>("aiUserSpend", userId),
    getConnection(userId),
  ]);
  return {
    exportedAt: new Date(),
    profile,
    careerProfile,
    plan,
    creditBalance,
    autoApplyRules,
    cloudApply,
    assistantUsage,
    aiSpend,
    // The connected address, never the token that can send from it.
    gmail: gmail && { email: gmail.email, status: gmail.status, connectedAt: gmail.connectedAt },
    ...Object.fromEntries(owned),
    payments,
  };
}

/**
 * Removes the person's records. Payment records stay, for tax and refunds; they
 * hold ids and amounts, no name or email. AI usage rows stay for cost totals,
 * with the user id cleared.
 */
export async function deleteAccountData(userId: string): Promise<{ deleted: number }> {
  const store = getStore();
  const user = await store.get<{ createdAt?: Date }>("users", userId);
  let deleted = 0;
  const remove = async (collection: string, id: string) => {
    await store.delete(collection, id);
    deleted++;
  };
  // Gives the inbox permission back to Google before forgetting it.
  await disconnectGmail(userId);
  // A sign-in that was started and never finished still names them.
  for (const collection of ["gmailStates", "gmailPending"]) {
    for (const row of await mine(collection, userId)) {
      await remove(collection, row.id as string);
    }
  }
  // The uploaded files themselves, before their records go.
  for (const file of await listCvFiles(userId)) {
    await removeCvFile(userId, file.id);
    deleted++;
  }

  // Written first: a still-valid sign-in token must not recreate the account.
  await store.set("deletedAccounts", userId, { id: userId, deletedAt: new Date() });

  for (const [collection, docId] of OWNED) {
    for (const row of await mine(collection, userId)) {
      const id = docId(row, userId);
      // Charge markers are keyed by the build or application they paid for.
      if (["builds", "applications", "interviews", "roadmaps"].includes(collection)) {
        await store.delete("creditCharges", id);
      }
      await remove(collection, id);
    }
  }
  // The assistant charges one credit per block of messages.
  const chat = await store.get<{ sent: number }>("chatCounters", userId);
  for (let sent = 0; sent <= (chat?.sent ?? 0); sent += MESSAGES_PER_CREDIT) {
    await store.delete("creditCharges", chatChargeId(userId, sent));
  }
  for (const session of await mine("guestSessions", userId, "convertedUserId")) {
    await remove("guestSessions", session.id as string);
  }
  for (const row of await mine("aiUsage", userId)) {
    await store.set("aiUsage", row.id as string, { ...row, userId: null });
  }
  for (const id of usageIds(userId, user?.createdAt ?? new Date())) {
    await store.delete("usage", id);
  }
  for (const collection of KEYED) await remove(collection, userId);
  return { deleted };
}
