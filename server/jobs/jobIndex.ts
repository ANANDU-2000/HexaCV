/**
 * Search runs over a compact index of open jobs kept in a few documents, so a
 * search costs a handful of reads instead of one per job.
 */
import { randomUUID } from "node:crypto";
import type { JobSummary } from "@shared/jobs";
import { getStore } from "../store";
import { getBlockedJobs } from "./blocked";

export type IndexEntry = JobSummary & {
  sourceId: string;
  dedupeKey: string;
  contentHash: string;
  /** A copy of a listing another source already provides. */
  hidden: boolean;
};

type Meta = { version: string; shards: number; builtAt: string };
type Shard = { payload: string };

const COLLECTION = "jobIndex";
/** Firestore documents are limited to 1 MiB. */
const SHARD_BYTES = 850_000;
const CACHE_MS = 5 * 60_000;

let cache: { at: number; entries: IndexEntry[]; builtAt: string | null } | null = null;

export function clearIndexCache(): void {
  cache = null;
}

function shardsOf(entries: IndexEntry[]): string[] {
  const shards: string[] = [];
  let rows: string[] = [];
  let size = 2;
  for (const entry of entries) {
    const row = JSON.stringify(entry);
    const bytes = Buffer.byteLength(row) + 1;
    if (rows.length && size + bytes > SHARD_BYTES) {
      shards.push(`[${rows.join(",")}]`);
      rows = [];
      size = 2;
    }
    rows.push(row);
    size += bytes;
  }
  if (rows.length) shards.push(`[${rows.join(",")}]`);
  return shards;
}

export async function writeIndex(entries: IndexEntry[], now = new Date()): Promise<void> {
  const store = getStore();
  const previous = await store.get<Meta>(COLLECTION, "meta");
  const version = randomUUID().slice(0, 8);
  const shards = shardsOf(entries);
  // New shards first, then the pointer, so readers never see half an index.
  for (let i = 0; i < shards.length; i++) {
    await store.set(COLLECTION, `${version}-${i}`, { payload: shards[i] });
  }
  await store.set(COLLECTION, "meta", {
    version,
    shards: shards.length,
    builtAt: now.toISOString(),
  } satisfies Meta);
  if (previous) {
    for (let i = 0; i < previous.shards; i++) {
      await store.delete(COLLECTION, `${previous.version}-${i}`);
    }
  }
  clearIndexCache();
}

export async function readIndex(): Promise<{ entries: IndexEntry[]; builtAt: string | null }> {
  if (cache && Date.now() - cache.at < CACHE_MS) return cache;
  const store = getStore();
  const meta = await store.get<Meta>(COLLECTION, "meta");
  const entries: IndexEntry[] = [];
  for (let i = 0; i < (meta?.shards ?? 0); i++) {
    const shard = await store.get<Shard>(COLLECTION, `${meta!.version}-${i}`);
    if (shard) entries.push(...(JSON.parse(shard.payload) as IndexEntry[]));
  }
  const blocked = await getBlockedJobs();
  for (const entry of entries) if (blocked.has(entry.id)) entry.hidden = true;
  cache = { at: Date.now(), entries, builtAt: meta?.builtAt ?? null };
  return cache;
}
