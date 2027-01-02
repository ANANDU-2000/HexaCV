/** Admin only. Every change to someone's account or money is written to the audit log. */
import { TRPCError } from "@trpc/server";
import { z } from "zod";
import { revokeSessions, setAdminClaim } from "../_core/auth";
import { onceAtATime } from "../_core/singleFlight";
import { adminProcedure, recentSignIn, router } from "../_core/trpc";
import { getAllApiKeys, setAiPaused, testApiKey, upsertModelRoute, isAiPaused } from "../apiKeyManager";
import {
  clearConfigValue,
  getEncryptionStatus,
  getRuntimeConfigSchema,
  listConfigEntries,
  loadRuntimeConfig,
  setConfigValue,
} from "../config/runtimeConfig";
import * as db from "../db";
import { blockJob, getBlockedJobs, unblockJob } from "../jobs/blocked";
import { readIndex } from "../jobs/jobIndex";
import { adminRefundPaymentOrder, listPaymentOrders } from "../payments/razorpay";
import { buildAdminUsageStats } from "../usageTracker";
import { AUDIT_GROUPS, listAudit, searchAudit, writeAudit, type AuditGroup } from "./audit";
import { getGoogleReportingStats } from "./googleReporting";
import { getDbBackendInfo, getHealth } from "./health";
import { featureUsage, getOverview, listUsers, productUse, searchPayments, searchUsers, userActivity } from "./reports";

const userId = z.string().min(1).max(128);
const reason = z.string().trim().min(3).max(500);
/** Kept in the log when given, for changes that are easy to undo. */
const why = z.string().trim().max(500).optional();
const search = z.string().trim().max(100).optional();
const moment = z.string().datetime().optional();
const page = z.number().int().min(1).max(1000).default(1);
const dir = z.enum(["asc", "desc"]).default("desc");
const tier = z.enum(["free", "starter", "pro", "proPlus", "sprint90"]);
const range = z
  .object({ from: z.string().datetime(), to: z.string().datetime() })
  .refine(v => Date.parse(v.to) >= Date.parse(v.from), "The end date is before the start date.")
  .refine(v => Date.parse(v.to) - Date.parse(v.from) <= 367 * 86_400_000, "Pick a year or less.");

async function existingUser(id: string): Promise<db.User> {
  const user = await db.getUser(id);
  if (!user) throw new TRPCError({ code: "NOT_FOUND", message: "User not found" });
  return user;
}

export const adminRouter = router({
  overview: adminProcedure
    .input(range)
    .query(({ input }) => getOverview(new Date(input.from), new Date(input.to))),

  users: adminProcedure
    .input(z.object({ email: z.string().trim().max(200).optional() }))
    .query(({ input }) => listUsers(input.email || undefined)),

  /** Search, filter and sort accounts, a page at a time. */
  userList: adminProcedure
    .input(
      z.object({
        q: search,
        status: z.enum(["active", "suspended"]).optional(),
        role: z.enum(["user", "admin"]).optional(),
        plan: tier.optional(),
        from: moment,
        to: moment,
        sort: z.enum(["createdAt", "lastSignedIn", "name"]).default("createdAt"),
        dir,
        page,
      })
    )
    .query(({ input }) => searchUsers(input)),

  product: adminProcedure
    .input(range)
    .query(({ input }) => productUse(new Date(input.from), new Date(input.to))),

  userActivity: adminProcedure.input(z.object({ userId })).query(async ({ input, ctx }) => {
    await existingUser(input.userId);
    await writeAudit({ actorId: ctx.user.id, action: "user.view", targetId: input.userId });
    return userActivity(input.userId);
  }),

  setSuspended: adminProcedure
    .input(z.object({ userId, suspended: z.boolean(), reason }))
    .mutation(async ({ input, ctx }) => {
      const user = await existingUser(input.userId);
      if (input.suspended && user.role === "admin") {
        throw new TRPCError({ code: "BAD_REQUEST", message: "Remove their admin role first." });
      }
      await db.setUserSuspended(user.id, input.suspended);
      if (input.suspended) await revokeSessions(user.id);
      await writeAudit({
        actorId: ctx.user.id,
        action: input.suspended ? "user.suspend" : "user.reactivate",
        targetId: user.id,
        reason: input.reason,
      });
      return { success: true as const };
    }),

  setUserRole: adminProcedure
    .use(recentSignIn)
    .input(z.object({ userId, role: z.enum(["user", "admin"]), reason }))
    .mutation(async ({ input, ctx }) => {
      const user = await existingUser(input.userId);
      return onceAtATime(["admin-roles"], async () => {
        const active = user.role === "admin" && !user.suspended;
        if (active && input.role === "user" && (await db.countAdmins()) <= 1) {
          throw new TRPCError({ code: "BAD_REQUEST", message: "Cannot demote the only remaining admin" });
        }
        // Written first, so a change that half happens is still on record.
        await writeAudit({ actorId: ctx.user.id, action: "user.role.request", targetId: user.id, reason: input.reason });
        await setAdminClaim(user.id, input.role === "admin");
        const result = await db.setUserRole(user.id, input.role);
        await revokeSessions(user.id);
        await writeAudit({ actorId: ctx.user.id, action: `user.role.${input.role}`, targetId: user.id, reason: input.reason });
        return result;
      });
    }),

  /** A pass given or ended by hand. Paid passes go through Razorpay. */
  grantPass: adminProcedure
    .input(z.object({ userId, tier, reason }))
    .mutation(async ({ input, ctx }) => {
      const user = await existingUser(input.userId);
      const result = await db.updateSubscription(user.id, input.tier);
      await writeAudit({
        actorId: ctx.user.id,
        action: input.tier === "free" ? "pass.end" : "pass.grant",
        targetId: user.id,
        reason: input.reason,
      });
      return result;
    }),

  payments: adminProcedure.query(async () => {
    const orders = await listPaymentOrders(200);
    const emails = new Map(
      await Promise.all(
        Array.from(new Set(orders.map(o => o.userId))).map(
          async id => [id, (await db.getUser(id))?.email ?? null] as const
        )
      )
    );
    return orders.map(order => ({ ...order, email: emails.get(order.userId) ?? null }));
  }),

  /** Checkouts with sums for the dates chosen. Money always comes from these records. */
  paymentList: adminProcedure
    .input(
      z.object({
        q: search,
        status: z.enum(["pending", "verified", "failed", "refunded"]).optional(),
        plan: tier.optional(),
        from: moment,
        to: moment,
        sort: z.enum(["createdAt", "amountPaise"]).default("createdAt"),
        dir,
        page,
      })
    )
    .query(({ input }) => searchPayments(input)),

  refundPayment: adminProcedure
    .use(recentSignIn)
    .input(z.object({ paymentOrderId: z.string().min(1).max(64), reason }))
    .mutation(async ({ input, ctx }) => {
      await writeAudit({ actorId: ctx.user.id, action: "payment.refund.request", targetId: input.paymentOrderId, reason: input.reason });
      let result;
      try {
        result = await adminRefundPaymentOrder({
          paymentOrderId: input.paymentOrderId,
          reason: input.reason,
          adminUserId: ctx.user.id,
        });
      } catch (e) {
        throw new TRPCError({ code: "BAD_REQUEST", message: (e as Error).message || "Refund failed" });
      }
      await writeAudit({ actorId: ctx.user.id, action: "payment.refund", targetId: result.order.userId, reason: input.reason });
      return { duplicate: result.duplicate };
    }),

  listings: adminProcedure
    .input(
      z.object({
        q: search,
        location: search,
        source: z.string().max(100).optional(),
        state: z.enum(["shown", "duplicate", "removed"]).optional(),
        page,
      })
    )
    .query(async ({ input }) => {
      const [index, blocked] = await Promise.all([readIndex(), getBlockedJobs()]);
      const words = (input.q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
      const place = (input.location ?? "").toLowerCase();
      const stateOf = (entry: (typeof index.entries)[number]) =>
        blocked.has(entry.id) ? "removed" : entry.hidden ? "duplicate" : "shown";
      const matches = index.entries.filter(entry => {
        const text = `${entry.title} ${entry.company} ${entry.location} ${entry.source}`.toLowerCase();
        return (
          words.every(word => text.includes(word)) &&
          (!place || entry.location.toLowerCase().includes(place)) &&
          (!input.source || entry.source === input.source) &&
          (!input.state || stateOf(entry) === input.state)
        );
      });
      const totals = { shown: 0, duplicate: 0, removed: 0 };
      const sources = new Map<string, number>();
      for (const entry of index.entries) {
        totals[stateOf(entry)]++;
        sources.set(entry.source, (sources.get(entry.source) ?? 0) + 1);
      }
      const size = 25;
      return {
        total: matches.length,
        pages: Math.max(1, Math.ceil(matches.length / size)),
        totals,
        sources: Array.from(sources, ([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count),
        jobs: matches.slice((input.page - 1) * size, input.page * size).map(entry => ({
          id: entry.id,
          title: entry.title,
          company: entry.company,
          location: entry.location,
          source: entry.source,
          applyUrl: entry.applyUrl,
          duplicate: entry.hidden && !blocked.has(entry.id),
          removed: blocked.has(entry.id),
        })),
      };
    }),

  setListingRemoved: adminProcedure
    .input(z.object({ id: z.string().regex(/^[a-f0-9]{32}$/), removed: z.boolean(), reason: why }))
    .mutation(async ({ input, ctx }) => {
      await (input.removed ? blockJob(input.id) : unblockJob(input.id));
      await writeAudit({ actorId: ctx.user.id, action: input.removed ? "job.remove" : "job.restore", targetId: input.id, reason: input.reason });
      return { success: true as const };
    }),

  tickets: adminProcedure.query(async () => {
    const tickets = await db.listSupportTickets();
    const ids = Array.from(new Set(tickets.map(ticket => ticket.userId)));
    const people = new Map(await Promise.all(ids.map(async id => [id, await db.getUser(id)] as const)));
    return tickets.map(ticket => ({
      ...ticket,
      name: people.get(ticket.userId)?.name ?? null,
      email: people.get(ticket.userId)?.email ?? null,
    }));
  }),

  setTicketStatus: adminProcedure
    .input(z.object({ id: z.string().max(64), status: z.enum(["open", "in_progress", "resolved"]), reason: why }))
    .mutation(async ({ input, ctx }) => {
      const ticket = await db.resolveSupportTicket(input.id, input.status);
      if (!ticket) throw new TRPCError({ code: "NOT_FOUND" });
      await writeAudit({ actorId: ctx.user.id, action: `ticket.${input.status}`, targetId: ticket.userId, reason: input.reason });
      return { success: true as const };
    }),

  usage: adminProcedure.query(() => buildAdminUsageStats()),

  featureUsage: adminProcedure
    .input(z.object({ days: z.number().int().min(1).max(31) }))
    .query(({ input }) => featureUsage(input.days)),

  setAiPaused: adminProcedure.input(z.object({ paused: z.boolean(), reason: why })).mutation(async ({ input, ctx }) => {
    await setAiPaused(input.paused);
    await writeAudit({ actorId: ctx.user.id, action: input.paused ? "ai.pause" : "ai.resume", reason: input.reason });
    return { aiPaused: isAiPaused() };
  }),

  setModelRoute: adminProcedure
    .input(
      z.object({
        id: z.string().max(128).optional(),
        stage: z.string().min(1).max(50),
        tier: z.string().min(1).max(50),
        provider: z.string().min(1).max(50),
        model: z.string().min(1).max(128),
        rpmLimit: z.number().int().positive(),
        rpdLimit: z.number().int().positive(),
        priority: z.number().int(),
      })
    )
    .mutation(async ({ input, ctx }) => {
      const route = await upsertModelRoute({ ...input, updatedBy: ctx.user.email || ctx.user.id });
      await writeAudit({ actorId: ctx.user.id, action: "ai.route", reason: `${input.stage}: ${input.model}` });
      return { route };
    }),

  /** Which keys the server has. Values are never shown in plaintext. */
  keys: adminProcedure.query(async () => {
    await loadRuntimeConfig();
    return getAllApiKeys();
  }),

  /** Full metadata-only dynamic configuration vault backed by encrypted Firestore. */
  configList: adminProcedure.query(async () => {
    await loadRuntimeConfig(true);
    const [dbInfo] = await Promise.all([getDbBackendInfo()]);
    return {
      db: dbInfo,
      encryption: getEncryptionStatus(),
      entries: listConfigEntries(),
    };
  }),

  setConfigValue: adminProcedure
    .use(recentSignIn)
    .input(z.object({ keyName: z.string().min(1).max(64), value: z.string().max(8192) }))
    .mutation(async ({ input, ctx }) => {
      const schema = getRuntimeConfigSchema(input.keyName);
      if (!schema) throw new TRPCError({ code: "BAD_REQUEST", message: "Unknown config key." });
      try {
        const entry = await setConfigValue(input.keyName, input.value, ctx.user.email || ctx.user.id);
        // Never write the secret value itself into the audit log.
        await writeAudit({
          actorId: ctx.user.id,
          action: schema.isSecret ? "config.secret.update" : "config.setting.update",
          targetId: input.keyName,
          reason: schema.isSecret ? `${schema.label} rotated (encrypted in DB)` : `${schema.label} = ${entry.value ?? ""}`,
        });
        return { entry };
      } catch (e) {
        throw new TRPCError({ code: "BAD_REQUEST", message: (e as Error).message });
      }
    }),

  clearConfigValue: adminProcedure
    .use(recentSignIn)
    .input(z.object({ keyName: z.string().min(1).max(64) }))
    .mutation(async ({ input, ctx }) => {
      const schema = getRuntimeConfigSchema(input.keyName);
      if (!schema) throw new TRPCError({ code: "BAD_REQUEST", message: "Unknown config key." });
      const entry = await clearConfigValue(input.keyName);
      await writeAudit({
        actorId: ctx.user.id,
        action: "config.override.clear",
        targetId: input.keyName,
        reason: `${schema.label} reverted to server env/default`,
      });
      return { entry };
    }),

  testKey: adminProcedure
    .input(z.object({ keyName: z.string().max(64) }))
    .mutation(async ({ input, ctx }) => {
      await loadRuntimeConfig();
      const result = await testApiKey(input.keyName);
      await writeAudit({ actorId: ctx.user.id, action: "config.key.test", targetId: input.keyName.slice(0, 64), reason: result.success ? "Passed" : "Failed" });
      return result;
    }),

  dbStatus: adminProcedure.query(() => getDbBackendInfo()),

  health: adminProcedure.query(async () => {
    await loadRuntimeConfig();
    return getHealth();
  }),

  googleReporting: adminProcedure
    .input(z.object({ days: z.union([z.literal(7), z.literal(28), z.literal(90)]).default(28) }))
    .query(async ({ input }) => {
      await loadRuntimeConfig();
      return getGoogleReportingStats(input.days);
    }),

  auditList: adminProcedure
    .input(
      z.object({
        q: search,
        group: z.enum(Object.keys(AUDIT_GROUPS) as [AuditGroup, ...AuditGroup[]]).optional(),
        from: moment,
        to: moment,
        page,
      })
    )
    .query(({ input }) => searchAudit(input)),

  audit: adminProcedure.query(async () => {
    const entries = await listAudit(200);
    const ids = Array.from(new Set(entries.flatMap(e => [e.actorId, e.targetId]).filter((id): id is string => Boolean(id))));
    const emails = new Map(
      await Promise.all(ids.map(async id => [id, (await db.getUser(id.split("/")[0]))?.email ?? null] as const))
    );
    return entries.map(entry => ({
      ...entry,
      actor: emails.get(entry.actorId) ?? entry.actorId,
      target: entry.targetId ? (emails.get(entry.targetId) ?? entry.targetId) : null,
    }));
  }),
});
