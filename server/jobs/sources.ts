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

/** Each of these listed at least three India roles when checked on 1 January 2027. Also added once. */
const M3_BOARDS: Array<[JobSourceType, string, string]> = [
  ["greenhouse", "sigmoid", "Sigmoid"],
  ["greenhouse", "anaplan", "Anaplan"],
  ["greenhouse", "payoneer", "Payoneer"],
  ["greenhouse", "smartsheet", "Smartsheet"],
  ["greenhouse", "alphasense", "AlphaSense"],
  ["greenhouse", "celonis", "Celonis"],
  ["greenhouse", "stage", "KKR"],
  ["greenhouse", "tide", "Tide"],
  ["greenhouse", "roblox", "Roblox"],
  ["greenhouse", "fivetran", "Fivetran"],
  ["greenhouse", "cloudsek", "CloudSEK"],
  ["greenhouse", "freshprints", "Fresh Prints"],
  ["greenhouse", "jfrog", "JFrog"],
  ["greenhouse", "netskope", "Netskope"],
  ["greenhouse", "glance", "Glance"],
  ["greenhouse", "chargepoint", "ChargePoint"],
  ["greenhouse", "sumologic", "Sumo Logic"],
  ["greenhouse", "toast", "Toast"],
  ["greenhouse", "anthropic", "Anthropic"],
  ["greenhouse", "turing", "Turing"],
  ["greenhouse", "zuora", "Zuora"],
  ["greenhouse", "datadog", "Datadog"],
  ["greenhouse", "worldquant", "WorldQuant"],
  ["greenhouse", "newrelic", "New Relic"],
  ["greenhouse", "singlestore", "SingleStore"],
  ["greenhouse", "yugabyte", "YugabyteDB"],
  ["greenhouse", "launchdarkly", "LaunchDarkly"],
  ["greenhouse", "mixpanel", "Mixpanel"],
  ["greenhouse", "xendit", "Xendit"],
  ["greenhouse", "agoda", "Agoda"],
  ["greenhouse", "neo4j", "Neo4j"],
  ["greenhouse", "starburst", "Starburst"],
  ["lever", "gohighlevel", "HighLevel"],
  ["lever", "extremenetworks", "Extreme Networks"],
  ["lever", "saviynt", "Saviynt"],
  ["lever", "acceldata", "Acceldata"],
  ["lever", "nium", "Nium"],
  ["lever", "netomi", "Netomi"],
  ["lever", "outreach", "Outreach"],
  ["ashby", "sophos", "Sophos"],
  ["ashby", "tekion", "Tekion"],
  ["ashby", "airwallex", "Airwallex"],
  ["ashby", "openai", "OpenAI"],
  ["ashby", "snowflake", "Snowflake"],
  ["ashby", "clickhouse", "ClickHouse"],
  ["ashby", "signoz", "SigNoz"],
  ["ashby", "uipath", "UiPath"],
  ["ashby", "anyscale", "Anyscale"],
  ["ashby", "atlan", "Atlan"],
  ["ashby", "cerebras", "Cerebras"],
  ["ashby", "gainsight", "Gainsight"],
  ["smartrecruiters", "BoschGroup", "Bosch Group"],
  ["smartrecruiters", "Nagarro1", "Nagarro"],
  ["smartrecruiters", "Sutherland", "Sutherland"],
  ["smartrecruiters", "Wabtec", "Wabtec"],
  ["smartrecruiters", "LinkedIn3", "LinkedIn"],
  ["smartrecruiters", "AveryDennison", "Avery Dennison"],
  ["smartrecruiters", "Wise", "Wise"],
  ["smartrecruiters", "HitachiSolutions", "Hitachi Solutions"],
  ["smartrecruiters", "Endava", "Endava"],
  ["smartrecruiters", "Continental", "Continental"],
  ["smartrecruiters", "SGS", "SGS"],
  ["smartrecruiters", "Blend360", "Blend360"],
  ["smartrecruiters", "WesternDigital", "Western Digital"],
];

/** Very large employers, and boards that listed jobs in India or the Gulf on 1 January 2027. Also added once. */
const M4_BOARDS: Array<[JobSourceType, string, string]> = [
  ["successfactors", "southasiacareers.deloitte.com", "Deloitte"],
  ["successfactors", "careers.ey.com/ey", "EY"],
  ["successfactors", "careers.hcltech.com", "HCLTech"],
  ["successfactors", "careers.wipro.com", "Wipro"],
  ["phenom", "jobs-ta.pwc.com/global/en", "PwC"],
  ["phenom", "careers.quest-global.com/global/en", "Quest Global"],
  ["greenhouse", "binance", "Binance"],
  ["greenhouse", "bybit", "Bybit"],
  ["greenhouse", "careem", "Careem"],
  ["greenhouse", "okx", "OKX"],
  ["greenhouse", "tamara", "Tamara"],
  ["greenhouse", "cognite", "Cognite"],
  ["greenhouse", "deliveroo", "Deliveroo"],
  ["greenhouse", "adyen", "Adyen"],
  ["greenhouse", "fastly", "Fastly"],
  ["greenhouse", "figma", "Figma"],
  ["greenhouse", "graphcore", "Graphcore"],
  ["greenhouse", "scaleai", "Scale AI"],
  ["greenhouse", "tenstorrent", "Tenstorrent"],
  ["lever", "aldar", "Aldar"],
  ["lever", "crypto", "Crypto.com"],
  ["ashby", "leantech", "Lean Technologies"],
  ["ashby", "thndr", "Thndr"],
  ["ashby", "ziina", "Ziina"],
  ["ashby", "cohere", "Cohere"],
  ["ashby", "deepgram", "Deepgram"],
  ["ashby", "elevenlabs", "ElevenLabs"],
  ["ashby", "harvey", "Harvey"],
  ["ashby", "notion", "Notion"],
  ["ashby", "redis", "Redis"],
  ["ashby", "thoughtworks", "Thoughtworks"],
  ["ashby", "writer", "Writer"],
  ["ashby", "zapier", "Zapier"],
  ["smartrecruiters", "AccorHotel", "Accor"],
  ["smartrecruiters", "DeliveryHero", "Delivery Hero"],
  ["smartrecruiters", "EtihadAirways5", "Etihad Airways"],
  ["smartrecruiters", "AbbVie", "AbbVie"],
  ["smartrecruiters", "TurnerTownsend", "Turner & Townsend"],
  ["smartrecruiters", "Version1", "Version 1"],
  ["smartrecruiters", "Ubisoft2", "Ubisoft"],
  ["smartrecruiters", "Devoteam", "Devoteam"],
  ["smartrecruiters", "Socotec", "Socotec"],
  ["smartrecruiters", "ixigo", "ixigo"],
  ["smartrecruiters", "cars24", "Cars24"],
  ["smartrecruiters", "nobroker", "NoBroker"],
  ["smartrecruiters", "whatfix", "Whatfix"],
];

/** Each of these had at least two India roles, some posted since September, when read on 1 January 2027. Also added once. */
const M5_BOARDS: Array<[JobSourceType, string, string]> = [
  ["greenhouse", "ethoslife", "Ethos"],
  ["greenhouse", "point72", "Point72"],
  ["greenhouse", "pubmatic", "PubMatic"],
  ["greenhouse", "nice", "NICE"],
  ["greenhouse", "squarepointcapital", "Squarepoint Capital"],
  ["greenhouse", "orioninnovation", "Orion Innovation"],
  ["greenhouse", "five9", "Five9"],
  ["greenhouse", "imc", "IMC Trading"],
  ["greenhouse", "scopely", "Scopely"],
  ["greenhouse", "tripactions", "Navan"],
  ["greenhouse", "appian", "Appian"],
  ["greenhouse", "towerresearchcapital", "Tower Research Capital"],
  ["greenhouse", "gomotive", "Motive"],
  ["greenhouse", "aqr", "AQR"],
  ["greenhouse", "zoominfo", "ZoomInfo"],
  ["greenhouse", "ivalua", "Ivalua"],
  ["greenhouse", "contentstack", "Contentstack"],
  ["greenhouse", "yext", "Yext"],
  ["greenhouse", "harnessinc", "Harness"],
  ["greenhouse", "gravitonresearchcapital", "Graviton Research Capital"],
  ["greenhouse", "zinnia", "Zinnia"],
  ["greenhouse", "taboola", "Taboola"],
  ["greenhouse", "flexport", "Flexport"],
  ["greenhouse", "6sense", "6sense"],
  ["greenhouse", "showpad", "Showpad"],
  ["greenhouse", "vonage", "Vonage"],
  ["greenhouse", "appsflyer", "AppsFlyer"],
  ["greenhouse", "jumptrading", "Jump Trading"],
  ["greenhouse", "waymo", "Waymo"],
  ["greenhouse", "project44", "project44"],
  ["greenhouse", "fourkites", "FourKites"],
  ["greenhouse", "aviatrix", "Aviatrix"],
  ["greenhouse", "c3iot", "C3 AI"],
  ["greenhouse", "godaddy", "GoDaddy"],
  ["greenhouse", "westernunion", "Western Union"],
  ["lever", "veeva", "Veeva"],
  ["lever", "coupa", "Coupa"],
  ["lever", "tala", "Tala"],
  ["ashby", "cynlr", "CynLr"],
  ["ashby", "airbound", "Airbound"],
  ["ashby", "inovalon", "Inovalon"],
  ["ashby", "bureau", "Bureau"],
  ["ashby", "ema", "Ema"],
  ["ashby", "bolna", "Bolna"],
  ["ashby", "uptimeai", "UptimeAI"],
  ["ashby", "level-ai", "Level AI"],
  ["ashby", "commure", "Commure"],
  ["ashby", "siteminder", "SiteMinder"],
  ["ashby", "hinge-health", "Hinge Health"],
  ["ashby", "telus-digital", "TELUS Digital"],
  ["ashby", "apollo", "Apollo.io"],
  ["ashby", "demandbase", "Demandbase"],
  ["smartrecruiters", "Grab", "Grab"],
  ["smartrecruiters", "Shippeo", "Shippeo"],
  ["smartrecruiters", "Xplor", "Xplor"],
  ["workable", "rentokil-initial", "Rentokil Initial"],
  ["workable", "apna", "Apna"],
  ["workable", "2070health", "2070 Health"],
  ["workable", "innovaccer-analytics", "Innovaccer"],
  ["workable", "pricelabs", "PriceLabs"],
  ["workable", "blue-altair", "Blue Altair"],
  ["workable", "vinmar-international", "Vinmar International"],
  ["workable", "evidence-action", "Evidence Action"],
  ["workable", "euromonitor", "Euromonitor"],
  ["workable", "cognna", "COGNNA"],
  ["workable", "seekho", "Seekho"],
];

/** Adzuna searches, skipped until its key is set. Also added once. */
const ADZUNA_SEARCHES = [
  "software developer", "AI engineer", "data analyst", "sales executive", "HR executive",
  "digital marketing", "accountant", "customer support", "civil engineer", "fresher",
];

const JOOBLE_SEARCHES = ["software developer", "AI engineer", "data analyst", "sales executive", "HR executive", "digital marketing", "accountant", "customer support", "civil engineer", "fresher"];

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
  const seeded = await store.get<{ parks?: boolean; m2?: boolean; adzuna?: boolean; m3?: boolean; jooble?: boolean; m4?: boolean; m5Saved?: boolean }>("config", "jobSeeds");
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
  if (!seeded?.adzuna) {
    const existingIds = new Set([...sources, ...added].map(s => s.id));
    added.push(...ADZUNA_SEARCHES.map(query => newSource("adzuna", query, "")).filter(s => !existingIds.has(s.id)));
  }
  if (!seeded?.m3 || !seeded?.jooble) {
    const existingIds = new Set([...sources, ...added].map(s => s.id));
    added.push(...M3_BOARDS.map(([type, token, company]) => newSource(type, token, company)).filter(s => !existingIds.has(s.id)));
  }
  if (!seeded?.m4) {
    const existingIds = new Set([...sources, ...added].map(s => s.id));
    added.push(...M4_BOARDS.map(([type, token, company]) => newSource(type, token, company)).filter(s => !existingIds.has(s.id)));
  }
  if (!seeded?.jooble) {
    const existingIds = new Set([...sources, ...added].map(s => s.id));
    added.push(...JOOBLE_SEARCHES.map(query => newSource("jooble", query, "")).filter(s => !existingIds.has(s.id)));
  }
  // m5 was first marked as done without its boards being saved, so m5Saved is the marker that counts.
  if (!seeded?.m5Saved) {
    const existingIds = new Set([...sources, ...added].map(s => s.id));
    added.push(...M5_BOARDS.map(([type, token, company]) => newSource(type, token, company)).filter(s => !existingIds.has(s.id)));
  }
  if (added.length) {
    for (const source of added.filter(a => !sources.some(s => s.id === a.id))) await store.set(SOURCES, source.id, source);
    sources = [...sources, ...added.filter(a => !sources.some(s => s.id === a.id))];
  }
  if (!seeded?.parks || !seeded?.m2 || !seeded?.adzuna || !seeded?.m3 || !seeded?.m4 || !seeded?.m5Saved) {
    await store.set("config", "jobSeeds", { ...seeded, parks: true, m2: true, adzuna: true, m3: true, jooble: true, m4: true, m5: true, m5Saved: true });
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
