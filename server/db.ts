/**
 * Data access for users, resumes and account records. All storage goes through
 * getStore() (Firestore); user ids are Firebase Auth uids.
 */
import { createHash, randomUUID } from "crypto";
import { grantSignupFreeCredit } from "./credits";
import { getStore } from "./store";
import { resolveSubscriptionWithGrace } from "./subscriptionGrace";

export * from "./countryData";

const DAY_MS = 24 * 60 * 60 * 1000;

// ——— Users ———

export type UserRole = "user" | "admin";

export type User = {
  id: string;
  name: string | null;
  email: string | null;
  loginMethod: string | null;
  role: UserRole;
  evaluationOptOut: boolean;
  createdAt: Date;
  updatedAt: Date;
  lastSignedIn: Date;
};

type UserDoc = User & {
  /** Set when an admin is demoted, so an older token cannot restore the role. */
  adminRevoked?: boolean;
};

export async function getUser(id: string): Promise<User | null> {
  return getStore().get<UserDoc>("users", id);
}

/** Creates the profile on first sign-in and keeps it in step afterwards. */
export async function syncUser(identity: {
  id: string;
  email: string | null;
  name: string | null;
  loginMethod: string | null;
  adminClaim: boolean;
}): Promise<User> {
  const store = getStore();
  const now = new Date();
  const existing = await store.get<UserDoc>("users", identity.id);
  const role: UserRole =
    identity.adminClaim && !existing?.adminRevoked ? "admin" : "user";

  if (!existing) {
    const user: UserDoc = {
      id: identity.id,
      name: identity.name,
      email: identity.email,
      loginMethod: identity.loginMethod,
      role,
      evaluationOptOut: false,
      createdAt: now,
      updatedAt: now,
      lastSignedIn: now,
    };
    await store.set("users", user.id, user);
    await grantSignupFreeCredit(user.id);
    return user;
  }

  const user: UserDoc = {
    ...existing,
    // A name the person edited in settings wins over the provider's.
    name: existing.name || identity.name,
    email: identity.email ?? existing.email,
    loginMethod: identity.loginMethod ?? existing.loginMethod,
    role,
  };
  const changed =
    user.name !== existing.name ||
    user.email !== existing.email ||
    user.loginMethod !== existing.loginMethod ||
    user.role !== existing.role ||
    now.getTime() - existing.lastSignedIn.getTime() > 60 * 60 * 1000;

  if (changed) {
    user.updatedAt = now;
    user.lastSignedIn = now;
    await store.set("users", user.id, user);
  }
  return user;
}

async function patchUser(
  id: string,
  patch: Partial<UserDoc>
): Promise<User | null> {
  const store = getStore();
  const existing = await store.get<UserDoc>("users", id);
  if (!existing) return null;
  const user = { ...existing, ...patch, updatedAt: new Date() };
  await store.set("users", id, user);
  return user;
}

export async function setUserEvaluationOptOut(
  userId: string,
  optOut: boolean
): Promise<void> {
  await patchUser(userId, { evaluationOptOut: optOut });
}

export async function updateUserProfile(
  userId: string,
  data: { name?: string }
): Promise<User | null> {
  return patchUser(userId, data.name === undefined ? {} : { name: data.name });
}

export async function countAdmins(): Promise<number> {
  return getStore().count("users", [["role", "==", "admin"]]);
}

export async function setUserRole(
  userId: string,
  role: UserRole
): Promise<{ id: string; role: UserRole } | null> {
  const user = await patchUser(userId, {
    role,
    adminRevoked: role !== "admin",
  });
  return user ? { id: user.id, role: user.role } : null;
}

// ——— Resumes ———

export type ResumeRecord = {
  id: string;
  userId: string;
  title: string;
  templateId: string;
  content: string;
  jobDescriptionId?: string | null;
  createdAt: Date;
  updatedAt: Date;
  deletedAt?: Date | null;
};

export async function createResume(
  data: Omit<ResumeRecord, "createdAt" | "updatedAt" | "deletedAt">
): Promise<ResumeRecord> {
  const now = new Date();
  const resume: ResumeRecord = {
    ...data,
    createdAt: now,
    updatedAt: now,
    deletedAt: null,
  };
  await getStore().set("resumes", resume.id, resume);
  return resume;
}

export async function getResume(id: string): Promise<ResumeRecord | undefined> {
  return (await getStore().get<ResumeRecord>("resumes", id)) ?? undefined;
}

export async function updateResume(
  id: string,
  userId: string,
  data: Partial<
    Pick<
      ResumeRecord,
      "title" | "templateId" | "content" | "jobDescriptionId" | "deletedAt"
    >
  >
): Promise<ResumeRecord | undefined> {
  const existing = await getResume(id);
  if (!existing || existing.userId !== userId) return undefined;
  const resume: ResumeRecord = { ...existing, ...data, updatedAt: new Date() };
  await getStore().set("resumes", id, resume);
  return resume;
}

export async function listResumes(userId: string): Promise<ResumeRecord[]> {
  const rows = await getStore().list<ResumeRecord>("resumes", {
    where: [["userId", "==", userId]],
  });
  return rows
    .filter(r => !r.deletedAt)
    .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
}

/** Soft delete, so the resume can be restored. */
export async function deleteResume(
  id: string,
  userId: string
): Promise<boolean> {
  return Boolean(await updateResume(id, userId, { deletedAt: new Date() }));
}

export async function restoreResume(id: string, userId: string) {
  return updateResume(id, userId, { deletedAt: null });
}

export type ResumeVersion = {
  id: string;
  resumeId: string;
  userId: string;
  version: number;
  title: string;
  templateId: string;
  content: string;
  createdAt: Date;
};

export async function getResumeHistory(
  resumeId: string,
  userId: string
): Promise<ResumeVersion[]> {
  const rows = await getStore().list<ResumeVersion>("resumeHistory", {
    where: [
      ["resumeId", "==", resumeId],
      ["userId", "==", userId],
    ],
  });
  return rows.sort((a, b) => b.version - a.version);
}

export async function saveResumeHistory(
  userId: string,
  resumeId: string,
  title: string,
  templateId: string,
  content: string
): Promise<ResumeVersion> {
  const [latest] = await getResumeHistory(resumeId, userId);
  const entry: ResumeVersion = {
    id: randomUUID(),
    resumeId,
    userId,
    version: (latest?.version ?? 0) + 1,
    title,
    templateId,
    content,
    createdAt: new Date(),
  };
  await getStore().set("resumeHistory", entry.id, entry);
  return entry;
}

// ——— Job descriptions ———

export type JobDescriptionRecord = {
  id: string;
  userId: string | null;
  title: string;
  description: string;
  keywords: string;
  isCustom: boolean;
  createdAt: Date;
};

const PRESET_JOB_DESCRIPTIONS: JobDescriptionRecord[] = [
  {
    id: "preset-1",
    userId: null,
    title: "Full-Stack Developer",
    description:
      "Looking for a full stack engineer with expertise in React, Node.js, and databases.",
    keywords: JSON.stringify([
      "React",
      "Node.js",
      "databases",
      "TypeScript",
      "SQL",
    ]),
    isCustom: false,
    createdAt: new Date(0),
  },
  {
    id: "preset-2",
    userId: null,
    title: "Frontend Engineer",
    description:
      "Seeking a frontend developer specialized in UI animations, React, CSS, and web responsiveness.",
    keywords: JSON.stringify([
      "React",
      "CSS",
      "animations",
      "HTML",
      "Figma",
    ]),
    isCustom: false,
    createdAt: new Date(0),
  },
];

export async function createJobDescription(
  data: Omit<JobDescriptionRecord, "createdAt">
): Promise<JobDescriptionRecord> {
  const record = { ...data, createdAt: new Date() };
  await getStore().set("jobDescriptions", record.id, record);
  return record;
}

export async function getJobDescription(
  id: string
): Promise<JobDescriptionRecord | undefined> {
  const preset = PRESET_JOB_DESCRIPTIONS.find(jd => jd.id === id);
  if (preset) return preset;
  if (!id || id.includes("/")) return undefined;
  return (
    (await getStore().get<JobDescriptionRecord>("jobDescriptions", id)) ??
    undefined
  );
}

export async function listJobDescriptions(
  userId?: string
): Promise<JobDescriptionRecord[]> {
  if (!userId) return PRESET_JOB_DESCRIPTIONS;
  const own = await getStore().list<JobDescriptionRecord>("jobDescriptions", {
    where: [["userId", "==", userId]],
  });
  own.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return [...own, ...PRESET_JOB_DESCRIPTIONS];
}

export async function deleteJobDescription(
  id: string,
  userId: string
): Promise<boolean> {
  const store = getStore();
  const record = await store.get<JobDescriptionRecord>("jobDescriptions", id);
  if (record?.userId !== userId) return false;
  await store.delete("jobDescriptions", id);
  return true;
}

// ——— Subscriptions ———

export async function getSubscription(userId: string) {
  return resolveSubscriptionWithGrace(userId);
}

export { updateSubscription } from "./subscriptionGrace";

// ——— Support tickets ———

export type SupportTicket = {
  id: string;
  userId: string;
  title: string;
  description: string;
  status: string;
  priority: string;
  createdAt: Date;
  updatedAt: Date;
};

export async function listSupportTickets(
  userId?: string
): Promise<SupportTicket[]> {
  const store = getStore();
  if (userId === undefined) {
    return store.list<SupportTicket>("supportTickets", {
      orderBy: ["createdAt", "desc"],
      limit: 500,
    });
  }
  const rows = await store.list<SupportTicket>("supportTickets", {
    where: [["userId", "==", userId]],
  });
  return rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
}

export async function createSupportTicket(
  userId: string,
  title: string,
  description: string,
  priority = "medium"
): Promise<SupportTicket> {
  const now = new Date();
  const ticket: SupportTicket = {
    id: randomUUID(),
    userId,
    title,
    description,
    status: "open",
    priority,
    createdAt: now,
    updatedAt: now,
  };
  await getStore().set("supportTickets", ticket.id, ticket);
  return ticket;
}

export async function resolveSupportTicket(id: string, status = "resolved") {
  const store = getStore();
  const ticket = await store.get<SupportTicket>("supportTickets", id);
  if (!ticket) return null;
  const updated = { ...ticket, status, updatedAt: new Date() };
  await store.set("supportTickets", id, updated);
  return updated;
}

// ——— Cloud backups ———

export type CloudBackup = {
  id: string;
  userId: string;
  type: string;
  name: string;
  content: string;
  createdAt: Date;
  updatedAt: Date;
};

/** One backup per (user, type, name): saving again overwrites it. */
export async function saveCloudBackup(
  userId: string,
  type: string,
  name: string,
  content: unknown
): Promise<CloudBackup> {
  const store = getStore();
  const id = createHash("sha256")
    .update(JSON.stringify([userId, type, name]))
    .digest("hex")
    .slice(0, 32);
  const now = new Date();
  const existing = await store.get<CloudBackup>("cloudBackups", id);
  const backup: CloudBackup = {
    id,
    userId,
    type,
    name,
    content: typeof content === "string" ? content : JSON.stringify(content),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
  };
  await store.set("cloudBackups", id, backup);
  return backup;
}

export async function listCloudBackups(
  userId: string,
  type: string
): Promise<CloudBackup[]> {
  const rows = await getStore().list<CloudBackup>("cloudBackups", {
    where: [
      ["userId", "==", userId],
      ["type", "==", type],
    ],
  });
  return rows.sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime());
}

export async function deleteCloudBackup(
  id: string,
  userId: string
): Promise<boolean> {
  const store = getStore();
  const backup = await store.get<CloudBackup>("cloudBackups", id);
  if (backup?.userId !== userId) return false;
  await store.delete("cloudBackups", id);
  return true;
}

// ——— Guest sessions ———

export type GuestSession = {
  id: string;
  deviceUid: string;
  createdAt: Date;
  lastActiveAt: Date;
  converted: boolean;
  convertedUserId: string | null;
  convertedAt: Date | null;
};

export async function trackGuestSession(
  id: string,
  deviceUid: string
): Promise<GuestSession> {
  const store = getStore();
  const now = new Date();
  const existing = await store.get<GuestSession>("guestSessions", id);
  const session: GuestSession = {
    ...(existing ?? {
      id,
      createdAt: now,
      converted: false,
      convertedUserId: null,
      convertedAt: null,
    }),
    deviceUid,
    lastActiveAt: now,
  };
  await store.set("guestSessions", id, session);
  return session;
}

export async function convertGuestSession(
  id: string,
  userId: string
): Promise<GuestSession | null> {
  const store = getStore();
  const existing = await store.get<GuestSession>("guestSessions", id);
  // A session already claimed by one account is not handed to another.
  if (!existing || existing.converted) return existing;
  const now = new Date();
  const session: GuestSession = {
    ...existing,
    converted: true,
    convertedUserId: userId,
    convertedAt: now,
    lastActiveAt: now,
  };
  await store.set("guestSessions", id, session);
  return session;
}

// ——— Admin ———

/** Counts and money come from stored records only. */
export async function getAnalyticsSummary() {
  const store = getStore();
  const since = new Date(Date.now() - 30 * DAY_MS);
  const [
    totalUsers,
    totalGuests,
    converted,
    activeAccounts,
    activeGuests,
    resumesCreated,
    paidOrders,
  ] = await Promise.all([
    store.count("users"),
    store.count("guestSessions"),
    store.count("guestSessions", [["converted", "==", true]]),
    store.count("users", [["lastSignedIn", ">=", since]]),
    store.count("guestSessions", [["lastActiveAt", ">=", since]]),
    store.count("resumes"),
    store.list<{ amountPaise: number }>("paymentOrders", {
      where: [["status", "==", "verified"]],
    }),
  ]);

  return {
    totalUsers,
    totalGuests,
    conversionRate: totalGuests
      ? Math.round((converted / totalGuests) * 100)
      : 0,
    activeUsers: activeAccounts + activeGuests,
    resumesCreated,
    revenueRupees: paidOrders.reduce((sum, o) => sum + o.amountPaise, 0) / 100,
  };
}

export async function getCRMUsersList() {
  const store = getStore();
  const users = await store.list<UserDoc>("users", {
    orderBy: ["createdAt", "desc"],
    limit: 500,
  });
  return Promise.all(
    users.map(async ({ adminRevoked: _adminRevoked, ...user }) => {
      const [sub, resumesCount] = await Promise.all([
        store.get<{ tier: string; status: string }>("subscriptions", user.id),
        store.count("resumes", [["userId", "==", user.id]]),
      ]);
      return {
        ...user,
        tier: sub && sub.status !== "cancelled" ? sub.tier : "free",
        resumesCount,
      };
    })
  );
}
