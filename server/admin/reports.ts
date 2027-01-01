/**
 * Numbers for the admin area, all counted from stored records. Visitor traffic,
 * countries and devices live in Google Analytics and are not repeated here.
 */
import { getPlans, isActivePass, type Pass } from "../billing/plans";
import { getUsage } from "../credits";
import * as db from "../db";
import { readIndex } from "../jobs/jobIndex";
import { searchRequestsThisMonth } from "../jobs/sources";
import { listUserPayments, type PaymentOrder } from "../payments/razorpay";
import { getStore } from "../store";
import { listAudit } from "./audit";

type Row = Record<string, unknown>;
const DAY = 24 * 60 * 60 * 1000;

/** Each day's AI totals are one document, so a range is one read per day. */
async function aiTotals(from: Date, to: Date) {
  const ids: string[] = [];
  for (let t = Date.parse(from.toISOString().slice(0, 10)); t <= to.getTime(); t += DAY) {
    ids.push(new Date(t).toISOString().slice(0, 10));
  }
  const days = await Promise.all(
    ids.map(id => getStore().get<{ calls: number; spendUsd: number }>("aiDaily", id))
  );
  let calls = 0;
  let spendUsd = 0;
  for (const day of days) {
    calls += day?.calls ?? 0;
    spendUsd += day?.spendUsd ?? 0;
  }
  return { calls, spendUsd };
}

export async function getOverview(from: Date, to: Date) {
  const store = getStore();
  const within = (value: unknown) => {
    const time = value instanceof Date ? value.getTime() : Date.parse(String(value));
    return time >= from.getTime() && time <= to.getTime();
  };
  /** Records dated inside the range. One range filter each, so no composite index. */
  const since = async <T = Row>(collection: string, field: string, value: Date | string) =>
    (await store.list<T>(collection, { where: [[field, ">=", value]] })).filter(row =>
      within((row as Row)[field])
    );
  const iso = from.toISOString();

  const [
    totalUsers,
    activeUsers,
    suspendedUsers,
    newUsers,
    guests,
    orders,
    verified,
    resumes,
    profiles,
    saved,
    applications,
    applied,
    emails,
    ai,
    index,
    searchRequests,
  ] = await Promise.all([
    store.count("users"),
    store.count("users", [["lastSignedIn", ">=", from]]),
    store.count("users", [["suspended", "==", true]]),
    since<db.User>("users", "createdAt", from),
    since<{ converted: boolean }>("guestSessions", "createdAt", from),
    since<PaymentOrder>("paymentOrders", "createdAt", from),
    store.list<PaymentOrder>("paymentOrders", { where: [["status", "==", "verified"]] }),
    since("resumes", "createdAt", from),
    since("careerProfiles", "updatedAt", iso),
    since("savedJobs", "savedAt", iso),
    since("applications", "createdAt", iso),
    since("applications", "appliedAt", iso),
    since<{ test: boolean }>("automationQueue", "sentAt", iso),
    aiTotals(from, to),
    readIndex(),
    searchRequestsThisMonth(),
  ]);

  const paid = orders.filter(o => o.status === "verified");
  const refunded = orders.filter(o => o.status === "refunded");
  const sum = (list: PaymentOrder[]) => list.reduce((total, o) => total + o.amountPaise, 0);
  const payingUsers = new Set(verified.map(o => o.userId)).size;

  // Where people stop: what share of the accounts made in this range did each step.
  const cohort = new Set(newUsers.map(user => user.id));
  const who = (rows: unknown[]) =>
    new Set((rows as Row[]).map(row => row.userId as string).filter(id => cohort.has(id))).size;
  const funnel = [
    { step: "Created an account", users: cohort.size },
    { step: "Added a resume", users: who(resumes) },
    { step: "Set up a career profile", users: who(profiles) },
    { step: "Saved a job", users: who(saved) },
    { step: "Started an application", users: who(applications) },
    { step: "Got a tailored draft", users: who((applications as Row[]).filter(a => a.draftedAt)) },
    { step: "Sent an email to an employer", users: who(emails.filter(e => !e.test)) },
    { step: "Marked it applied", users: who(applied) },
    { step: "Opened checkout", users: who(orders) },
    { step: "Paid", users: who([...paid, ...refunded]) },
  ];

  return {
    users: {
      total: totalUsers,
      new: newUsers.length,
      active: activeUsers,
      suspended: suspendedUsers,
      paying: payingUsers,
      freeToPaidPercent: totalUsers ? Math.round((payingUsers / totalUsers) * 1000) / 10 : 0,
    },
    visitors: { guestSessions: guests.length, converted: guests.filter(g => g.converted).length },
    payments: {
      revenuePaise: sum(paid),
      started: orders.length,
      successful: paid.length,
      failed: orders.filter(o => o.status === "failed").length,
      refunded: refunded.length,
      refundedPaise: sum(refunded),
    },
    ai,
    jobs: {
      open: index.entries.filter(e => !e.hidden).length,
      refreshedAt: index.builtAt,
      searchRequestsThisMonth: searchRequests,
    },
    activity: {
      resumes: resumes.length,
      applications: applications.length,
      applied: applied.length,
      savedJobs: saved.length,
    },
    funnel,
  };
}

/** Accounts, newest first. Counts only: resume contents are never read here. */
export async function listUsers(email?: string) {
  const store = getStore();
  const users = await store.list<db.User>("users", email
    ? { where: [["email", "==", email]] }
    : { orderBy: ["createdAt", "desc"], limit: 200 });
  return Promise.all(
    users.map(async user => {
      const [pass, resumes, applications] = await Promise.all([
        store.get<Pass>("subscriptions", user.id),
        store.count("resumes", [["userId", "==", user.id]]),
        store.count("applications", [["userId", "==", user.id]]),
      ]);
      return {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        loginMethod: user.loginMethod,
        suspended: Boolean(user.suspended),
        createdAt: user.createdAt,
        lastSignedIn: user.lastSignedIn,
        plan: isActivePass(pass) ? pass.tier : "free",
        resumes,
        applications,
      };
    })
  );
}

export async function userActivity(userId: string) {
  const store = getStore();
  const [usage, payments, tickets, savedJobs, applications, audit] = await Promise.all([
    getUsage(userId),
    listUserPayments(userId),
    db.listSupportTickets(userId),
    store.count("savedJobs", [["userId", "==", userId]]),
    store.list<{ status: string }>("applications", { where: [["userId", "==", userId]] }),
    listAudit(500),
  ]);
  const byStatus: Record<string, number> = {};
  for (const { status } of applications) byStatus[status] = (byStatus[status] ?? 0) + 1;
  return {
    usage,
    payments,
    savedJobs,
    applicationsByStatus: byStatus,
    tickets: tickets.map(({ id, title, status, createdAt }) => ({ id, title, status, createdAt })),
    audit: audit.filter(entry => entry.targetId === userId),
    plans: await getPlans(),
  };
}

type UsageRow = {
  stage: string;
  status: string;
  costUsd: string;
  userId: string | null;
  day: string;
  applicationId?: string | null;
};

/** What the AI cost for each application: every call made for it, added up. */
function perApplication(rows: UsageRow[]) {
  const costs = new Map<string, number>();
  let unlinked = 0;
  let calls = 0;
  for (const row of rows) {
    if (row.status === "error") continue;
    if (row.applicationId) calls++;
    if (row.applicationId) costs.set(row.applicationId, (costs.get(row.applicationId) ?? 0) + (Number(row.costUsd) || 0));
    else if (row.stage === "application_tailor" || row.stage === "application_email") unlinked++;
  }
  const all = Array.from(costs.values());
  const costUsd = all.reduce((sum, usd) => sum + usd, 0);
  return {
    count: all.length,
    costUsd,
    averageUsd: all.length ? costUsd / all.length : 0,
    averageCalls: all.length ? calls / all.length : 0,
    highestUsd: all.length ? Math.max(...all) : 0,
    /** Writing calls recorded without an application, so left out of the average. */
    unlinkedCalls: unlinked,
  };
}

/** AI use by feature and by day. Counts and cost only: no prompts, answers or resumes are read. */
export async function featureUsage(days: number) {
  const store = getStore();
  const from = new Date(Date.now() - (days - 1) * DAY);
  const day = from.toISOString().slice(0, 10);
  const since = from.toISOString().slice(0, 10) + "T00:00:00.000Z";
  const [rows, chats, interviews, roadmaps] = await Promise.all([
    store.list<UsageRow>("aiUsage", { where: [["day", ">=", day]] }),
    ...["conversations", "interviews", "roadmaps"].map(c => store.count(c, [["createdAt", ">=", since]])),
  ] as const);

  const features = new Map<string, { calls: number; failed: number; costUsd: number; users: Set<string> }>();
  const daily = new Map<string, { calls: number; failed: number; costUsd: number }>();
  for (const row of rows) {
    const f = features.get(row.stage) ?? { calls: 0, failed: 0, costUsd: 0, users: new Set<string>() };
    const d = daily.get(row.day) ?? { calls: 0, failed: 0, costUsd: 0 };
    for (const total of [f, d]) {
      total.calls++;
      total.costUsd += Number(row.costUsd) || 0;
      if (row.status === "error") total.failed++;
    }
    if (row.userId) f.users.add(row.userId);
    features.set(row.stage, f);
    daily.set(row.day, d);
  }
  return {
    days,
    applications: perApplication(rows),
    created: { chats: chats as number, interviews: interviews as number, roadmaps: roadmaps as number },
    features: Array.from(features, ([stage, f]) => ({ stage, ...f, users: f.users.size })).sort((a, b) => b.calls - a.calls),
    daily: Array.from(daily, ([date, d]) => ({ date, ...d })).sort((a, b) => b.date.localeCompare(a.date)),
  };
}
