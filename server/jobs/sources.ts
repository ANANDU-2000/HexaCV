/** Which boards and searches we pull from, and how often. Editable in admin. */
import type { JobSourceType } from "@shared/jobs";
import { getStore } from "../store";

export type JobSource = {
  id: string;
  type: JobSourceType;
  token: string;
  company: string;
  enabled: boolean;
  lastRunAt: string | null;
  /** When it last brought jobs. Missing on sources saved before this was kept. */
  lastOkAt?: string | null;
  lastStatus: "ok" | "empty" | "error" | "skipped" | null;
  lastError: string | null;
  jobCount: number;
};

export type JobSettings = {
  /** Hours between refreshes of company boards. */
  intervalHours: number;
  /** Hours between JSearch searches, which count against a monthly quota. */
  searchIntervalHours: number;
  searchMonthlyLimit: number;
};

const SOURCES = "jobSources";

export const DEFAULT_SETTINGS: JobSettings = {
  intervalHours: 6,
  searchIntervalHours: 24,
  // The free plan allows 200 requests a month; keep some back.
  searchMonthlyLimit: 180,
};

/** Kerala's IT parks. Added once to stores that already have sources, so removing one sticks. */
const PARKS: Array<[JobSourceType, string, string]> = [
  ["technopark", "technopark", ""],
  ["infopark", "infopark", ""],
];

/** Each of these listed India roles when checked on 26 December 2026. */
const DEFAULT_BOARDS: Array<[JobSourceType, string, string]> = [
  ["greenhouse", "razorpaysoftwareprivatelimited", "Razorpay"],
  ["greenhouse", "groww", "Groww"],
  ["greenhouse", "inmobi", "InMobi"],
  ["greenhouse", "highradius", "HighRadius"],
  ["greenhouse", "hackerrank", "HackerRank"],
  ["greenhouse", "druva", "Druva"],
  ["greenhouse", "observeai", "Observe.AI"],
  ["greenhouse", "okta", "Okta"],
  ["greenhouse", "mongodb", "MongoDB"],
  ["greenhouse", "zscaler", "Zscaler"],
  ["greenhouse", "purestorage", "Everpure"],
  ["greenhouse", "databricks", "Databricks"],
  ["greenhouse", "stripe", "Stripe"],
  ["greenhouse", "rubrik", "Rubrik"],
  ["greenhouse", "gitlab", "GitLab"],
  ["greenhouse", "twilio", "Twilio"],
  ["greenhouse", "elastic", "Elastic"],
  ["greenhouse", "commvault", "Commvault"],
  ["greenhouse", "samsara", "Samsara"],
  ["greenhouse", "coinbase", "Coinbase"],
  ["greenhouse", "airbnb", "Airbnb"],
  ["lever", "paytm", "Paytm"],
  ["lever", "meesho", "Meesho"],
  ["lever", "cred", "CRED"],
  ["lever", "zeta", "Zeta"],
  ["lever", "mindtickle", "Mindtickle"],
  ["lever", "hevodata", "Hevo Data"],
];

/**
 * Live-verified 30 Dec 2026: Ashby & SmartRecruiters employers hiring in India.
 * Added once via `config/jobSeeds.m2` so admins can disable/remove any source permanently.
 */
const M2_BOARDS: Array<[JobSourceType, string, string]> = [
  ["ashby", "sarvam", "Sarvam AI"],
  ["ashby", "composio", "Composio"],
  ["ashby", "supabase", "Supabase"],
  ["ashby", "posthog", "PostHog"],
  ["ashby", "perplexity", "Perplexity"],
  ["smartrecruiters", "Swiggy", "Swiggy"],
  ["smartrecruiters", "Freshworks", "Freshworks"],
  ["smartrecruiters", "Experian", "Experian"],
  ["smartrecruiters", "NielsenIQ", "NielsenIQ"],
  ["smartrecruiters", "Eurofins", "Eurofins"],
];

const M2_SEARCHES = [
  "sales executive business development fresher jobs in India",
  "HR recruiter talent acquisition fresher jobs in India",
  "digital marketing fresher jobs in India",
  "accounts finance analyst fresher jobs in India",
];

const DEFAULT_SEARCHES = [
  "software developer fresher jobs in India",
  "data analyst fresher jobs in India",
  "frontend developer jobs in India",
  ...M2_SEARCHES,
];

export function sourceId(type: JobSourceType, token: string): string {
  return `${type}-${token.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`.slice(0, 120);
}

function newSource(type: JobSourceType, token: string, company: string): JobSource {
  return {
    id: sourceId(type, token),
    type,
    token,
    company,
    enabled: true,
    lastRunAt: null,
    lastOkAt: null,
    lastStatus: null,
    lastError: null,
    jobCount: 0,
  };
}

export async function listSources(): Promise<JobSource[]> {
  const store = getStore();
  let sources = await store.list<JobSource>(SOURCES);
  const seeded = await store.get<{ parks?: boolean; m2?: boolean }>("config", "jobSeeds");
  const added = sources.length
    ? []
    : [
        ...DEFAULT_BOARDS.map(([type, token, company]) => newSource(type, token, company)),
        ...DEFAULT_SEARCHES.map(query => newSource("jsearch", query, "")),
      ];
  if (!seeded?.parks) {
    added.push(...PARKS.map(([type, token, company]) => newSource(type, token, company)).filter(p => !sources.some(s => s.id === p.id)));
  }
  if (!seeded?.m2) {
    const existingIds = new Set([...sources, ...added].map(s => s.id));
    for (const [type, token, company] of M2_BOARDS) {
      const next = newSource(type, token, company);
      if (!existingIds.has(next.id)) {
        added.push(next);
        existingIds.add(next.id);
      }
    }
    for (const query of M2_SEARCHES) {
      const next = newSource("jsearch", query, "");
      if (!existingIds.has(next.id)) {
        added.push(next);
        existingIds.add(next.id);
      }
    }
  }
  if (added.length) {
    for (const source of added) await store.set(SOURCES, source.id, source);
    sources = [...sources, ...added];
  }
  if (!seeded?.parks || !seeded?.m2) {
    await store.set("config", "jobSeeds", { ...seeded, parks: true, m2: true });
  }
  return sources.sort((a, b) => a.id.localeCompare(b.id));
}

export async function saveSource(source: JobSource): Promise<void> {
  await getStore().set(SOURCES, source.id, source);
}

export async function addSource(type: JobSourceType, token: string, company: string): Promise<JobSource> {
  const existing = (await listSources()).find(s => s.id === sourceId(type, token));
  if (existing) throw new Error("That source is already listed.");
  const source = newSource(type, token, company);
  await saveSource(source);
  return source;
}

export async function removeSource(id: string): Promise<void> {
  await getStore().delete(SOURCES, id);
}

export async function getJobSettings(): Promise<JobSettings> {
  const saved = await getStore().get<Partial<JobSettings>>("config", "jobs");
  return { ...DEFAULT_SETTINGS, ...saved };
}

export async function saveJobSettings(settings: JobSettings): Promise<void> {
  await getStore().set("config", "jobs", settings);
}

const month = (now: Date) => now.toISOString().slice(0, 7);

export async function searchRequestsThisMonth(now = new Date()): Promise<number> {
  const doc = await getStore().get<{ requests: number }>("providerUsage", `jsearch-${month(now)}`);
  return doc?.requests ?? 0;
}

export async function recordSearchRequests(count: number, now = new Date()): Promise<void> {
  const id = `jsearch-${month(now)}`;
  await getStore().transaction(async tx => {
    const doc = await tx.get<{ requests: number }>("providerUsage", id);
    tx.set("providerUsage", id, { requests: (doc?.requests ?? 0) + count });
  });
}
