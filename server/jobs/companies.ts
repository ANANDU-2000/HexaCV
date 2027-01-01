/** The company list, counted from the open jobs themselves, so it never needs editing. */
import { jobDomain } from "@shared/brand";
import { formUrl } from "@shared/cloudApply";
import { companyId, LINK_ONLY, REGIONS, type ApplyWay, type CompanyRow, type Region } from "@shared/companies";
import { isSearchSource, STATE_CITIES } from "@shared/jobs";
import { cloudKey } from "../cloudApply/browser";
import { getCloudSettings } from "../cloudApply/service";
import { readIndex, type IndexEntry } from "./jobIndex";

const KERALA = new Set<string>(STATE_CITIES.Kerala);
const SHOWN_PLACES = 4;

const regionOf = (job: IndexEntry): Region =>
  job.country ? "Gulf" : job.source === "technopark" || job.source === "infopark" || job.cities.some(c => KERALA.has(c)) || /\bkerala\b/i.test(job.location) ? "Kerala" : "India";

const wayOf = (job: IndexEntry, filling: boolean): ApplyWay => (filling && formUrl(job.applyUrl) ? "fills" : job.applyEmail && job.emailBasis !== "contact" ? "emails" : "finish");

/** Without "Pvt Ltd" at the end, which only pushes the name out of view. */
export const shortName = (name: string) => name.replace(/[\s,.(]+(?:(?:pvt|private|p)\b[\s.,)]*)?(?:ltd|limited|llp)\.?\s*$/i, "").trim() || name;

/** What appears most often, most common first. */
function common<T>(values: T[]): T[] {
  const counts = new Map<T, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return Array.from(counts).sort((a, b) => b[1] - a[1]).map(([value]) => value);
}

/** A company with jobs in India and the Gulf is in both, each with its own count. */
export function companiesOf(entries: IndexEntry[], filling: boolean): CompanyRow[] {
  const groups = new Map<string, IndexEntry[]>();
  for (const entry of entries) {
    // Search results name companies we haven't checked.
    if (entry.hidden || isSearchSource(entry.source)) continue;
    const key = `${companyId(entry.company)} ${entry.country ? "gulf" : ""}`;
    groups.set(key, [...(groups.get(key) ?? []), entry]);
  }
  const rows = Array.from(groups.values(), (jobs): CompanyRow => {
    const regions = jobs.map(regionOf);
    return {
      name: shortName(common(jobs.map(j => j.company))[0]),
      domain: jobs.map(jobDomain).find(Boolean) ?? null,
      // One Kochi job doesn't make a national employer a Kerala company.
      region: jobs[0].country ? "Gulf" : regions.filter(r => r === "Kerala").length * 2 >= jobs.length ? "Kerala" : "India",
      places: common(jobs.flatMap(j => (j.country ? [j.country] : j.cities))).slice(0, SHOWN_PLACES),
      open: jobs.length,
      way: common(jobs.map(j => wayOf(j, filling)))[0],
    };
  });
  return rows.sort((a, b) => REGIONS.indexOf(a.region) - REGIONS.indexOf(b.region) || b.open - a.open || a.name.localeCompare(b.name));
}

let cache: { key: string; rows: CompanyRow[] } | null = null;

export async function listCompanies() {
  const [index, settings] = await Promise.all([readIndex(), getCloudSettings()]);
  const filling = settings.enabled && !!cloudKey();
  const key = `${index.builtAt} ${index.entries.length} ${filling}`;
  if (cache?.key !== key) cache = { key, rows: companiesOf(index.entries, filling) };
  const held = new Set(cache.rows.map(row => companyId(row.name)));
  return { rows: cache.rows, links: LINK_ONLY.filter(c => !held.has(companyId(c.name))), updatedAt: index.builtAt };
}
