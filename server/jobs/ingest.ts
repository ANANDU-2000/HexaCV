/**
 * Refreshes jobs from every due source. A failed or suspicious fetch never
 * closes jobs; only a good answer does.
 */
import type { JobDetail } from "@shared/jobs";
import { loadRuntimeConfig } from "../config/runtimeConfig";
import { getStore } from "../store";
import { checkForms } from "./formQuestions";
import type { FetchDeps } from "./http";
import { clearIndexCache, readIndex, writeIndex, type IndexEntry } from "./jobIndex";
import { officialHiringPage, type OfficialDeps } from "../recipients/official";
import { hashOf, minYearsOf, normalizeJob, type NormalizedJob } from "./normalize";
import { PROVIDERS, isAdzunaConfigured, isJoobleConfigured, isJSearchConfigured } from "./providers";
import { isBigBoard, isSearchSource } from "@shared/jobs";
import {
  getJobSettings,
  listSources,
  recordSearchRequests,
  saveSource,
  searchRequestsThisMonth,
  type JobSettings,
  type JobSource,
} from "./sources";

/** Search results are partial, so a job is only dropped after this long unseen. */
const SEARCH_EXPIRY_MS = 21 * 24 * 60 * 60_000;
const WRITE_CONCURRENCY = 20;
const LOCK_MS = 15 * 60_000;
/** Company sites read in one run to check a contact address. */
const SITES_PER_RUN = 25;
/** Searches have request limits, so pressing Refresh again does not repeat one this soon. */
const SEARCH_REPEAT_MS = 6 * 60 * 60_000;
/** The hourly function stops at 9 minutes: no new source starts late, so there is time to save. */
const FETCH_BUDGET_MS = 6 * 60_000;

const BIG_BOARD_NEEDS_MS = 2 * 60_000;
/** Workable refuses calls for minutes after about four close together, so each hourly run reads a few boards. */
const WORKABLE_PER_RUN = 3;

export type IngestResult = {
  ran: number;
  failed: number;
  added: number;
  closed: number;
  open: number;
};

export type IngestOptions = {
  /** Ignore the schedule and run every enabled source now. */
  force?: boolean;
  /** Leave metered searches alone, so restarting a local server costs nothing. */
  boardsOnly?: boolean;
  now?: Date;
  deps?: FetchDeps;
  /** How company hiring pages are read. Left out, they are only read on a live run. */
  official?: OfficialDeps;
  budgetMs?: number;
};

async function inBatches<T>(items: T[], run: (item: T) => Promise<unknown>): Promise<void> {
  for (let i = 0; i < items.length; i += WRITE_CONCURRENCY) {
    await Promise.all(items.slice(i, i + WRITE_CONCURRENCY).map(run));
  }
}

function isDue(source: JobSource, settings: JobSettings, now: Date): boolean {
  if (!source.lastRunAt) return true;
  const hours = isSearchSource(source.type) ? settings.searchIntervalHours : settings.intervalHours;
  return now.getTime() - Date.parse(source.lastRunAt) >= hours * 3_600_000;
}

function entryOf(job: NormalizedJob, sourceId: string, previous: IndexEntry | undefined, now: string): IndexEntry {
  const { description, ...summary } = job;
  return {
    ...summary,
    sourceId,
    hidden: false,
    contentHash: hashOf(JSON.stringify(summary), description),
    firstSeenAt: previous?.firstSeenAt ?? now,
    lastSeenAt: now,
  };
}

function jobDoc(entry: IndexEntry, description: string): JobDetail & { sourceId: string } {
  const { hidden, contentHash, dedupeKey, ...summary } = entry;
  return { ...summary, description, status: "open" };
}

async function closeJob(id: string, now: string): Promise<void> {
  const store = getStore();
  const doc = await store.get<JobDetail>("jobs", id);
  if (doc) await store.set("jobs", id, { ...doc, status: "closed", closedAt: now });
}

/** Company boards win over search results that describe the same job. */
function markDuplicates(entries: IndexEntry[]): IndexEntry[] {
  const seen = new Set(entries.filter(e => !isSearchSource(e.source)).map(e => e.dedupeKey));
  // Large employers post the same job many times over; one of each is shown.
  const repeated = new Set<string>();
  return entries.map(entry => {
    if (isBigBoard(entry.source)) {
      const same = `${entry.dedupeKey} ${entry.location}`;
      const hidden = repeated.has(same);
      repeated.add(same);
      return { ...entry, hidden };
    }
    if (!isSearchSource(entry.source)) return { ...entry, hidden: false };
    const hidden = seen.has(entry.dedupeKey);
    seen.add(entry.dedupeKey);
    return { ...entry, hidden };
  });
}

/** Addresses a listing only names are looked up on the company's own hiring page. */
async function proveContacts(entries: IndexEntry[], deps: OfficialDeps, now: Date): Promise<number> {
  let sites = 0;
  let proved = 0;
  for (const entry of entries) {
    if (entry.emailBasis !== "contact" || !entry.applyEmail || sites >= SITES_PER_RUN) continue;
    try {
      const { page, fresh } = await officialHiringPage(entry.applyEmail, deps, now);
      if (fresh) sites++;
      if (!page) continue;
      Object.assign(entry, { emailBasis: "official", emailNote: `${page.sentence} (${page.url})`.slice(0, 400) });
      const doc = await getStore().get<JobDetail>("jobs", entry.id);
      if (doc) await getStore().set("jobs", entry.id, { ...doc, emailBasis: entry.emailBasis, emailNote: entry.emailNote });
      proved++;
    } catch (error) {
      console.warn("[jobs] hiring page check failed:", (error as Error).message);
    }
  }
  return proved;
}

async function takeLock(now: Date): Promise<boolean> {
  return getStore().transaction(async tx => {
    const lock = await tx.get<{ until: string }>("locks", "jobIngest");
    if (lock && Date.parse(lock.until) > now.getTime()) return false;
    tx.set("locks", "jobIngest", { until: new Date(now.getTime() + LOCK_MS).toISOString() });
    return true;
  });
}

async function run(options: IngestOptions): Promise<IngestResult> {
  const now = options.now ?? new Date();
  const stamp = now.toISOString();
  const settings = await getJobSettings();
  const sources = await listSources();

  clearIndexCache();
  const previous = new Map((await readIndex()).entries.map(e => [e.id, e]));
  const next = new Map(previous);
  const changed: Array<{ entry: IndexEntry; description: string }> = [];
  const closed: string[] = [];
  const result: IngestResult = { ran: 0, failed: 0, added: 0, closed: 0, open: 0 };
  // A source counts as read only once its jobs are saved.
  const read: JobSource[] = [];
  const started = Date.now();
  let workable = 0;

  const close = (entry: IndexEntry) => {
    next.delete(entry.id);
    closed.push(entry.id);
  };

  // Jobs from a source that was removed or switched off are no longer shown.
  const enabled = new Set(sources.filter(s => s.enabled).map(s => s.id));
  for (const entry of Array.from(previous.values())) {
    if (!enabled.has(entry.sourceId)) close(entry);
  }

  // Longest waiting first, so runs cut short by the time budget still reach every source.
  // Ones that take minutes, or are still catching up, come last and take turns, so they never hold up the rest.
  const slow = (source: JobSource) => Number(isBigBoard(source.type) || (!source.lastRunAt && !!source.lastOkAt));
  const last = (source: JobSource) => source.lastRunAt ?? source.lastOkAt ?? "";
  const waiting = [...sources].sort((a, b) => slow(a) - slow(b) || last(a).localeCompare(last(b)));
  for (const source of waiting) {
    if (!source.enabled) {
      if (source.jobCount) await saveSource({ ...source, jobCount: 0 });
      continue;
    }
    if (!options.force && !isDue(source, settings, now)) continue;
    if (options.force && isSearchSource(source.type) && source.lastRunAt && now.getTime() - Date.parse(source.lastRunAt) < SEARCH_REPEAT_MS) continue;
    // One of these can take longer than a short run has; the hourly refresh reads them.
    if (isBigBoard(source.type) && (options.budgetMs ?? FETCH_BUDGET_MS) < BIG_BOARD_NEEDS_MS) continue;
    // Left due, so the next run takes it first among the ones still waiting.
    if (result.ran && Date.now() - started >= (options.budgetMs ?? FETCH_BUDGET_MS)) continue;

    if (source.type === "workable" && workable++ >= WORKABLE_PER_RUN) continue;

    if (source.type === "jsearch") {
      if (options.boardsOnly) continue;
      const reason = !isJSearchConfigured()
        ? "Add RAPIDAPI_KEY to turn JSearch on."
        : (await searchRequestsThisMonth(now)) >= settings.searchMonthlyLimit
          ? "Monthly request limit reached."
          : null;
      if (reason) {
        await saveSource({ ...source, lastStatus: "skipped", lastError: reason });
        continue;
      }
    }

    if (source.type === "adzuna" || source.type === "jooble") {
      if (options.boardsOnly) continue;
      if (!(source.type === "adzuna" ? isAdzunaConfigured() : isJoobleConfigured())) {
        const name = source.type === "adzuna" ? "Adzuna ID and key" : "Jooble key";
        await saveSource({ ...source, lastStatus: "skipped", lastError: `Add the ${name} to turn it on.` });
        continue;
      }
    }

    const provider = PROVIDERS[source.type];
    const mine = Array.from(previous.values()).filter(e => e.sourceId === source.id);
    result.ran++;
    try {
      const held = new Map(mine.map(e => [e.id, e]));
      const away = new Set(isBigBoard(source.type) ? (await getStore().get<{ ids: string[] }>("jobElsewhere", source.id))?.ids : []);
      const fetched = await provider.fetchJobs(source, options.deps, externalId => held.has(hashOf(source.id, externalId)), externalId => away.has(externalId));
      if (fetched.elsewhere?.length) {
        await getStore().set("jobElsewhere", source.id, { ids: [...Array.from(away), ...fetched.elsewhere].slice(-5000) });
      }
      if (source.type === "jsearch") await recordSearchRequests(fetched.requests, now);
      const jobs = fetched.jobs
        .map(raw => normalizeJob(source.type, source.id, raw))
        .filter((job): job is NormalizedJob => job !== null);

      // A board that suddenly empties is more likely broken than filled.
      if (!jobs.length && !fetched.kept?.length && mine.length > 5) {
        await saveSource({
          ...source,
          lastRunAt: stamp,
          lastStatus: "empty",
          lastError: "Returned no India jobs; earlier ones were kept.",
        });
        continue;
      }

      const found = new Set<string>();
      for (const { externalId, closesAt } of fetched.kept ?? []) {
        const entry = held.get(hashOf(source.id, externalId))!;
        found.add(entry.id);
        // The text is not read again, so years named in the title are picked up here.
        next.set(entry.id, { ...entry, minYears: entry.minYears ?? minYearsOf(entry.title), closesAt: closesAt ?? entry.closesAt, lastSeenAt: stamp });
      }
      for (const job of jobs) {
        const before = previous.get(job.id);
        const entry = entryOf(job, source.id, before, stamp);
        found.add(job.id);
        next.set(job.id, entry);
        if (!before) result.added++;
        if (before?.contentHash !== entry.contentHash) {
          changed.push({ entry, description: job.description });
        }
      }

      for (const old of mine) {
        if (found.has(old.id)) continue;
        if (provider.complete || now.getTime() - Date.parse(old.lastSeenAt) > SEARCH_EXPIRY_MS) close(old);
      }

      read.push({
        ...source,
        // Listings still waiting are fetched on the next hourly run, not hours later.
        lastRunAt: fetched.more ? null : stamp,
        lastStatus: found.size ? "ok" : "empty",
        lastOkAt: found.size ? stamp : (source.lastOkAt ?? null),
        lastError: null,
        jobCount: Array.from(next.values()).filter(e => e.sourceId === source.id).length,
      });
    } catch (error) {
      result.failed++;
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`[jobs] ${source.id} failed: ${message}`);
      await saveSource({ ...source, lastRunAt: stamp, lastStatus: "error", lastError: message.slice(0, 200) });
    }
  }

  await inBatches(changed, ({ entry, description }) =>
    getStore().set("jobs", entry.id, jobDoc(entry, description))
  );
  await inBatches(closed, id => closeJob(id, stamp));

  if (result.ran || closed.length) {
    // Tests and injected fetches never reach real company sites by accident.
    const official = options.official ?? (options.deps?.fetch ? null : {});
    if (official) await proveContacts(Array.from(next.values()), official, now);
    const entries = markDuplicates(Array.from(next.values()));
    await writeIndex(entries, now);
    if (!options.deps?.fetch) await checkForms(sources, entries, {}, now).catch(error => console.warn("[jobs] forms not checked:", (error as Error).message));
  }
  for (const source of read) await saveSource(source);

  result.closed = closed.length;
  result.open = Array.from(next.values()).length;
  return result;
}

/** Returns null when a refresh is already running. */
export async function runIngestion(options: IngestOptions = {}): Promise<IngestResult | null> {
  // The scheduled refresh doesn't pass through the web app, which is what loads keys saved in Admin.
  await loadRuntimeConfig();
  if (!(await takeLock(options.now ?? new Date()))) return null;
  try {
    return await run(options);
  } finally {
    await getStore().delete("locks", "jobIngest");
  }
}
