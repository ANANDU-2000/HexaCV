/**
 * Numbers for the admin area, all counted from stored records. Visitor traffic,
 * countries and devices live in Google Analytics and are not repeated here.
 */
import { istDay, istDays, moneySummary, pageOf, previousWindow, shiftDay } from "@shared/adminMetrics";
import { getPlans, isActivePass, type Pass } from "../billing/plans";
import { getUsage } from "../credits";
import * as db from "../db";
import { readIndex } from "../jobs/jobIndex";
import { searchRequestsThisMonth } from "../jobs/sources";
import { listUserPayments, type PaymentOrder } from "../payments/razorpay";
import { getStore } from "../store";
import { userSpendUsd, unrecordedCalls } from "../usageTracker";
import type { AuditEntry } from "./audit";

type Row = Record<string, unknown>;
const DAY = 24 * 60 * 60 * 1000;

/** The most records one list reads. Past this, older ones are left out and the page says so. */
export const LIST_LIMIT = 5000;

/** Each day's AI totals are one document, so a range is one read per day. Those days run in UTC. */
async function aiDays(days: string[]) {
  const docs = await Promise.all(
    days.map(id => getStore().get<{ calls: number; spendUsd: number }>("aiDaily", id))
  );
  return days.map((date, i) => ({ date, calls: docs[i]?.calls ?? 0, spendUsd: docs[i]?.spendUsd ?? 0 }));
}

const aiSum = (days: { calls: number; spendUsd: number }[]) => ({
  calls: days.reduce((total, day) => total + day.calls, 0),
  spendUsd: days.reduce((total, day) => total + day.spendUsd, 0),
});

/** Records dated from `from` to `to`. One range filter, so no composite index. */
async function recordsIn<T = Row>(collection: string, field: string, from: Date, to: Date, asText: boolean, fields?: string[]) {
  const rows = await getStore().list<T>(collection, {
    where: [[field, ">=", asText ? from.toISOString() : from]],
    fields,
  });
  return rows.filter(row => inside((row as Row)[field], from, to));
}

function inside(value: unknown, from: Date, to: Date): boolean {
  const time = value instanceof Date ? value.getTime() : Date.parse(String(value));
  return time >= from.getTime() && time <= to.getTime();
}

/** How many of these records fall on each day in India. */
function countByDay(rows: unknown[], field: string): Map<string, number> {
  const days = new Map<string, number>();
  for (const row of rows as Row[]) {
    const day = istDay(row[field] as Date | string);
    days.set(day, (days.get(day) ?? 0) + 1);
  }
  return days;
}

export async function getOverview(from: Date, to: Date) {
  const store = getStore();
  const before = previousWindow(from, to);
  const days = istDays(from, to);
  const since = <T = Row>(collection: string, field: string, asText = false) =>
    recordsIn<T>(collection, field, from, to, asText);

  const [
    totalUsers,
    activeUsers,
    suspendedUsers,
    usersSinceBefore,
    guests,
    ordersSinceBefore,
    verified,
    resumes,
    profiles,
    saved,
    applications,
    applied,
    emails,
    aiNow,
    aiBefore,
    index,
    searchRequests,
  ] = await Promise.all([
    store.count("users"),
    store.count("users", [["lastSignedIn", ">=", from]]),
    store.count("users", [["suspended", "==", true]]),
    recordsIn<db.User>("users", "createdAt", before.from, to, false),
    since<{ converted: boolean }>("guestSessions", "createdAt"),
    recordsIn<PaymentOrder>("paymentOrders", "createdAt", before.from, to, false),
    store.list<PaymentOrder>("paymentOrders", { where: [["status", "==", "verified"]] }),
    since("resumes", "createdAt"),
    since("careerProfiles", "updatedAt", true),
    since("savedJobs", "savedAt", true),
    since("applications", "createdAt", true),
    since("applications", "appliedAt", true),
    since<{ test: boolean }>("automationQueue", "sentAt", true),
    aiDays(days),
    aiDays(days.map(day => shiftDay(day, -days.length))),
    readIndex(),
    searchRequestsThisMonth(),
  ]);

  const newUsers = usersSinceBefore.filter(user => inside(user.createdAt, from, to));
  const orders = ordersSinceBefore.filter(order => inside(order.createdAt, from, to));
  const earlierUsers = usersSinceBefore.filter(user => inside(user.createdAt, before.from, before.to));
  const earlierMoney = moneySummary(ordersSinceBefore.filter(order => inside(order.createdAt, before.from, before.to)));
  const money = moneySummary(orders);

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
      freeToPaidPercent: totalUsers ? Math.round((payingUsers / totalUsers) * 1000) / 10 : null,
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
    ai: aiSum(aiNow),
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
    money,
    /**
     * The equal period before, up to the same point in it. AI totals are kept by whole
     * day, so they can't be cut at a point: null while today is the only day asked for.
     */
    previous: {
      from: before.from,
      to: before.to,
      newUsers: earlierUsers.length,
      totalUsers: totalUsers - usersSinceBefore.filter(user => user.createdAt >= from).length,
      money: earlierMoney,
      ai: days.length === 1 && to.getTime() > Date.now() ? null : aiSum(aiBefore),
    },
    series: dailySeries(),
  };

  /** One row for each day, with the matching earlier day beside it. */
  function dailySeries() {
    const count = {
      users: countByDay(usersSinceBefore, "createdAt"),
      resumes: countByDay(resumes, "createdAt"),
      savedJobs: countByDay(saved, "savedAt"),
      applications: countByDay(applications, "createdAt"),
      applied: countByDay(applied, "appliedAt"),
    };
    const byDay = new Map<string, PaymentOrder[]>();
    for (const order of ordersSinceBefore) {
      const day = istDay(order.createdAt);
      byDay.set(day, [...(byDay.get(day) ?? []), order]);
    }
    return days.map((date, i) => {
      const earlier = shiftDay(date, -days.length);
      const today = moneySummary(byDay.get(date) ?? []);
      return {
        date,
        previousDate: earlier,
        newUsers: count.users.get(date) ?? 0,
        previousNewUsers: count.users.get(earlier) ?? 0,
        netPaise: today.netPaise,
        previousNetPaise: moneySummary(byDay.get(earlier) ?? []).netPaise,
        refundedPaise: today.refundedPaise,
        paid: today.paid,
        failed: today.failed,
        aiSpendUsd: aiNow[i]!.spendUsd,
        aiCalls: aiNow[i]!.calls,
        resumes: count.resumes.get(date) ?? 0,
        savedJobs: count.savedJobs.get(date) ?? 0,
        applications: count.applications.get(date) ?? 0,
        applied: count.applied.get(date) ?? 0,
      };
    });
  }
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

export type UserListInput = {
  q?: string;
  status?: "active" | "suspended";
  role?: "user" | "admin";
  plan?: string;
  from?: string;
  to?: string;
  sort: "createdAt" | "lastSignedIn" | "name";
  dir: "asc" | "desc";
  page: number;
};

/** Accounts found by name, email or state. Counts are read only for the page shown. */
export async function searchUsers(input: UserListInput) {
  const store = getStore();
  const [users, passes] = await Promise.all([
    store.list<db.User>("users", {
      orderBy: ["createdAt", "desc"],
      limit: LIST_LIMIT,
      fields: ["id", "name", "email", "role", "loginMethod", "suspended", "createdAt", "lastSignedIn"],
    }),
    store.list<Pass>("subscriptions", { where: [["endDate", ">=", new Date()]], fields: ["userId", "tier", "endDate"] }),
  ]);
  const plans = new Map(passes.filter(isActivePass).map(pass => [pass.userId, pass]));
  const words = (input.q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  const from = input.from ? new Date(input.from) : new Date(0);
  const to = input.to ? new Date(input.to) : new Date(8.64e15);
  const found = users.filter(user => {
    const text = `${user.name ?? ""} ${user.email ?? ""} ${user.id}`.toLowerCase();
    return (
      words.every(word => text.includes(word)) &&
      (!input.status || Boolean(user.suspended) === (input.status === "suspended")) &&
      (!input.role || user.role === input.role) &&
      (!input.plan || (plans.get(user.id)?.tier ?? "free") === input.plan) &&
      inside(user.createdAt, from, to)
    );
  });
  const way = input.dir === "asc" ? 1 : -1;
  found.sort((a, b) =>
    input.sort === "name"
      ? way * (a.name || a.email || "").localeCompare(b.name || b.email || "")
      : way * (a[input.sort].getTime() - b[input.sort].getTime())
  );
  const { rows, ...page } = pageOf(found, input.page, 25);
  return {
    ...page,
    capped: users.length >= LIST_LIMIT,
    users: await Promise.all(
      rows.map(async user => {
        const [resumes, applications] = await Promise.all([
          store.count("resumes", [["userId", "==", user.id]]),
          store.count("applications", [["userId", "==", user.id]]),
        ]);
        const pass = plans.get(user.id);
        return {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          suspended: Boolean(user.suspended),
          createdAt: user.createdAt,
          lastSignedIn: user.lastSignedIn,
          plan: pass?.tier ?? "free",
          planUntil: pass?.endDate ?? null,
          resumes,
          applications,
        };
      })
    ),
  };
}

export type PaymentListInput = {
  from?: string;
  to?: string;
  status?: PaymentOrder["status"];
  plan?: string;
  q?: string;
  sort: "createdAt" | "amountPaise";
  dir: "asc" | "desc";
  page: number;
};

/** Checkouts by the day they were opened, with the sums for the dates and plan chosen. */
export async function searchPayments(input: PaymentListInput) {
  const store = getStore();
  const read = await store.list<PaymentOrder>("paymentOrders", {
    ...(input.from ? { where: [["createdAt", ">=", new Date(input.from)] as [string, ">=", Date]] } : {}),
    orderBy: ["createdAt", "desc"],
    limit: LIST_LIMIT,
  });
  const to = input.to ? Date.parse(input.to) : Infinity;
  const dated = read.filter(o => o.createdAt.getTime() <= to && (!input.plan || (o.tier || "pro") === input.plan));

  const people = new Map<string, { name: string | null; email: string | null }>();
  const meet = async (orders: PaymentOrder[]) => {
    const ids = Array.from(new Set(orders.map(o => o.userId))).filter(id => !people.has(id));
    await Promise.all(
      ids.map(async id => {
        const user = await db.getUser(id);
        people.set(id, { name: user?.name ?? null, email: user?.email ?? null });
      })
    );
  };
  const words = (input.q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  // A name or email is on the account, not the order, so a search has to read them all.
  if (words.length) await meet(dated);
  const found = dated.filter(order => {
    if (input.status && order.status !== input.status) return false;
    const person = people.get(order.userId);
    const text = `${person?.name ?? ""} ${person?.email ?? ""} ${order.id} ${order.razorpayOrderId} ${order.razorpayPaymentId ?? ""}`.toLowerCase();
    return words.every(word => text.includes(word));
  });
  const way = input.dir === "asc" ? 1 : -1;
  found.sort((a, b) =>
    input.sort === "amountPaise" ? way * (a.amountPaise - b.amountPaise) : way * (a.createdAt.getTime() - b.createdAt.getTime())
  );
  const { rows, ...page } = pageOf(found, input.page, 25);
  await meet(rows);

  const days = new Map<string, PaymentOrder[]>();
  const tiers = new Map<string, PaymentOrder[]>();
  for (const order of dated) {
    const day = istDay(order.createdAt);
    const tier = order.tier || "pro";
    days.set(day, [...(days.get(day) ?? []), order]);
    tiers.set(tier, [...(tiers.get(tier) ?? []), order]);
  }
  return {
    ...page,
    capped: read.length >= LIST_LIMIT,
    summary: moneySummary(dated),
    byPlan: Array.from(tiers, ([tier, orders]) => ({ tier, ...moneySummary(orders) })).sort((a, b) => b.netPaise - a.netPaise),
    byDay: Array.from(days, ([date, orders]) => {
      const { netPaise, refundedPaise, paid, failed } = moneySummary(orders);
      return { date, netPaise, refundedPaise, paid, failed };
    }).sort((a, b) => a.date.localeCompare(b.date)),
    payments: rows.map(order => ({
      id: order.id,
      userId: order.userId,
      ...people.get(order.userId)!,
      tier: order.tier || "pro",
      amountPaise: order.amountPaise,
      currency: order.currency,
      days: order.days,
      credits: order.credits,
      sends: order.sends ?? null,
      status: order.status,
      razorpayOrderId: order.razorpayOrderId,
      razorpayPaymentId: order.razorpayPaymentId,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
    })),
  };
}

const PRODUCT = [
  { key: "resumes", collection: "resumes", field: "createdAt", asText: false },
  { key: "savedJobs", collection: "savedJobs", field: "savedAt", asText: true },
  { key: "applications", collection: "applications", field: "createdAt", asText: true },
  { key: "drafted", collection: "applications", field: "draftedAt", asText: true },
  { key: "applied", collection: "applications", field: "appliedAt", asText: true },
  { key: "chats", collection: "conversations", field: "createdAt", asText: true },
  { key: "interviews", collection: "interviews", field: "createdAt", asText: true },
  { key: "roadmaps", collection: "roadmaps", field: "createdAt", asText: true },
] as const;

/** What people made and did, by day, from the records they left. Only dates and owners are read. */
export async function productUse(from: Date, to: Date) {
  const before = previousWindow(from, to);
  const days = istDays(from, to);
  const measures = await Promise.all(
    PRODUCT.map(async ({ key, collection, field, asText }) => {
      const rows = await recordsIn(collection, field, before.from, to, asText, [field, "userId"]);
      const now = rows.filter(row => inside(row[field], from, to));
      const counts = countByDay(now, field);
      return {
        key,
        total: now.length,
        people: new Set(now.map(row => row.userId)).size,
        previous: rows.filter(row => inside(row[field], before.from, before.to)).length,
        days: days.map(day => counts.get(day) ?? 0),
      };
    })
  );
  return { days, measures };
}

export async function userActivity(userId: string) {
  const store = getStore();
  const [user, usage, payments, tickets, savedJobs, applications, audit, resumes, aiCalls, aiSpendUsd] = await Promise.all([
    db.getUser(userId),
    getUsage(userId),
    listUserPayments(userId),
    db.listSupportTickets(userId),
    store.count("savedJobs", [["userId", "==", userId]]),
    store.list<{ status: string }>("applications", { where: [["userId", "==", userId]] }),
    store.list<AuditEntry>("auditLogs", { where: [["targetId", "==", userId]] }),
    store.count("resumes", [["userId", "==", userId]]),
    store.count("aiUsage", [["userId", "==", userId]]),
    userSpendUsd(userId),
  ]);
  const byStatus: Record<string, number> = {};
  for (const { status } of applications) byStatus[status] = (byStatus[status] ?? 0) + 1;
  return {
    profile: user && {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      loginMethod: user.loginMethod,
      suspended: Boolean(user.suspended),
      createdAt: user.createdAt,
      lastSignedIn: user.lastSignedIn,
    },
    resumes,
    /** Calls since records began; spend is the last 30 days, as the budget counts it. */
    ai: { calls: aiCalls, spendUsd: aiSpendUsd },
    usage,
    payments,
    savedJobs,
    applicationsByStatus: byStatus,
    tickets: tickets.map(({ id, title, status, createdAt }) => ({ id, title, status, createdAt })),
    // Who looked at the account is on the audit page, not part of its history.
    audit: audit.filter(entry => entry.action !== "user.view").sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 50),
    plans: await getPlans(),
  };
}

type UsageRow = {
  stage: string;
  status: string;
  costUsd: string;
  userId: string | null;
  model?: string;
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
    averageUsd: all.length ? costUsd / all.length : null,
    averageCalls: all.length ? calls / all.length : null,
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
  const models = new Map<string, { calls: number; failed: number; costUsd: number }>();
  const daily = new Map<string, { calls: number; failed: number; costUsd: number; byModel: Record<string, number> }>();
  for (const row of rows) {
    const f = features.get(row.stage) ?? { calls: 0, failed: 0, costUsd: 0, users: new Set<string>() };
    const d = daily.get(row.day) ?? { calls: 0, failed: 0, costUsd: 0, byModel: {} };
    const model = row.model || "unknown";
    const m = models.get(model) ?? { calls: 0, failed: 0, costUsd: 0 };
    d.byModel[model] = (d.byModel[model] ?? 0) + (Number(row.costUsd) || 0);
    for (const total of [f, d, m]) {
      total.calls++;
      total.costUsd += Number(row.costUsd) || 0;
      if (row.status === "error") total.failed++;
    }
    if (row.userId) f.users.add(row.userId);
    features.set(row.stage, f);
    daily.set(row.day, d);
    models.set(model, m);
  }
  return {
    days,
    unrecorded: await unrecordedCalls(days),
    applications: perApplication(rows),
    created: { chats: chats as number, interviews: interviews as number, roadmaps: roadmaps as number },
    features: Array.from(features, ([stage, f]) => ({ stage, ...f, users: f.users.size })).sort((a, b) => b.calls - a.calls),
    models: Array.from(models, ([model, m]) => ({ model, ...m })).sort((a, b) => b.costUsd - a.costUsd || b.calls - a.calls),
    daily: Array.from(daily, ([date, d]) => ({ date, ...d })).sort((a, b) => b.date.localeCompare(a.date)),
  };
}
