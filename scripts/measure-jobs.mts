/**
 * Fetches the configured company boards into memory and reports what the listings
 * actually contain, with a random sample to check against the employers' pages.
 *
 *   npx tsx scripts/measure-jobs.mts [sample size]
 */
process.env.DATA_STORE = "memory";

const { runIngestion } = await import("../server/jobs/ingest");
const { readIndex } = await import("../server/jobs/jobIndex");
const { getJob } = await import("../server/jobs/search");
const { freshnessOf } = await import("../shared/freshness");

const run = await runIngestion({ boardsOnly: true });
const all = (await readIndex()).entries;
const open = all.filter(e => !e.hidden);
const now = new Date();
const share = (n: number) => `${n} (${Math.round((n / open.length) * 100)}%)`;
const count = (test: (e: (typeof open)[number]) => boolean) => share(open.filter(test).length);

const freshness: Record<string, number> = {};
for (const e of open) {
  const label = freshnessOf(e.postedAt, now).label;
  freshness[label] = (freshness[label] ?? 0) + 1;
}

console.log(JSON.stringify({
  measuredAt: now.toISOString(),
  run,
  open: open.length,
  hiddenDuplicates: all.length - open.length,
  companies: new Set(open.map(e => e.company)).size,
  withDate: count(e => !!e.postedAt),
  withKnownCity: count(e => e.cities.length > 0),
  withStatedYears: count(e => e.minYears !== null),
  withLevel: count(e => e.level !== "unknown"),
  tech: count(e => e.isTech),
  withApplicationEmail: count(e => !!e.applyEmail),
  freshness,
}, null, 2));

const size = Number(process.argv[2] ?? 25);
const sample = [...open].sort(() => Math.random() - 0.5).slice(0, size);
for (const [i, e] of sample.entries()) {
  const detail = await getJob(e.id);
  const experience = detail?.description.match(/[^.\n]{0,60}\b\d{1,2}\s*(?:\+|-|–|to)?\s*\d{0,2}\s*\+?\s*(?:years|yrs)[^.\n]{0,60}/i)?.[0]?.trim() ?? "-";
  const status = await fetch(e.applyUrl, { redirect: "follow", signal: AbortSignal.timeout(20_000) })
    .then(r => String(r.status))
    .catch(() => "no answer");
  console.log(`${i + 1}. ${e.company} | ${e.title} | ${e.location} -> ${e.cities.join("/") || "?"} | posted ${e.postedAt?.slice(0, 10) ?? "?"} | level ${e.level}, years ${e.minYears ?? "?"} | link ${status}\n   text: ${experience}\n   ${e.applyUrl}`);
}
process.exit(0);
