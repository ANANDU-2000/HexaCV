/**
 * Read-only Google Analytics 4 (Data API v1beta) and Search Console (Webmasters v3)
 * reporting for Admin → SEO & Analytics.
 *
 * Uses pure Node `crypto` RS256 JWT signing (zero extra dependencies) with a
 * service account JSON stored encrypted in Admin → Config & Keys.
 * Never returns fabricated metrics or leaks private keys/tokens.
 */
import { createSign } from "node:crypto";
import { getConfigValue } from "../config/runtimeConfig";

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const SCOPES = [
  "https://www.googleapis.com/auth/analytics.readonly",
  "https://www.googleapis.com/auth/webmasters.readonly",
].join(" ");
const TIMEOUT_MS = 12_000;

export type ServiceAccountCreds = {
  clientEmail: string;
  privateKey: string;
  tokenUri: string;
};

export type Ga4Report = {
  ok: true;
  propertyId: string;
  days: number;
  summary: {
    activeUsers: number;
    newUsers: number;
    sessions: number;
    pageViews: number;
    avgSessionSeconds: number;
  };
  topPages: { path: string; views: number; users: number }[];
  channels: { channel: string; sessions: number; users: number }[];
  countries: { country: string; users: number }[];
};

export type GscReport = {
  ok: true;
  siteUrl: string;
  days: number;
  summary: {
    clicks: number;
    impressions: number;
    ctr: number;
    position: number;
  };
  topQueries: { query: string; clicks: number; impressions: number; ctr: number; position: number }[];
  topPages: { page: string; clicks: number; impressions: number; ctr: number; position: number }[];
};

export type ReportingError = { ok: false; reason: string };

export type GoogleReportingResult = {
  days: number;
  configured: {
    gaPropertyId: boolean;
    gscSiteUrl: boolean;
    serviceAccount: boolean;
    serviceAccountEmail: string | null;
  };
  ga4: Ga4Report | ReportingError | null;
  gsc: GscReport | ReportingError | null;
};

type CachedToken = { email: string; token: string; expiresAt: number };
let tokenCache: CachedToken | null = null;

export function clearGoogleReportingTokenCache(): void {
  tokenCache = null;
}

export function parseServiceAccountJson(raw: string): ServiceAccountCreds | null {
  if (!raw || !raw.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const clientEmail = typeof parsed.client_email === "string" ? parsed.client_email.trim() : "";
    const privateKey = typeof parsed.private_key === "string" ? parsed.private_key.replace(/\\n/g, "\n").trim() : "";
    const tokenUri = typeof parsed.token_uri === "string" && parsed.token_uri.startsWith("https://") ? parsed.token_uri : TOKEN_URL;
    if (!clientEmail || !clientEmail.includes("@") || !privateKey.includes("PRIVATE KEY")) return null;
    if (tokenUri !== TOKEN_URL) return null;
    return { clientEmail, privateKey, tokenUri };
  } catch {
    return null;
  }
}

function b64url(input: string | Buffer): string {
  return Buffer.from(input).toString("base64url");
}

export function buildSignedJwt(creds: ServiceAccountCreds, nowSec = Math.floor(Date.now() / 1000)): string {
  const header = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const payload = b64url(
    JSON.stringify({
      iss: creds.clientEmail,
      scope: SCOPES,
      aud: creds.tokenUri,
      exp: nowSec + 3600,
      iat: nowSec,
    })
  );
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${payload}`);
  signer.end();
  const signature = signer.sign(creds.privateKey, "base64url");
  return `${header}.${payload}.${signature}`;
}

async function getAccessToken(creds: ServiceAccountCreds, fetchFn: typeof fetch): Promise<string> {
  if (tokenCache && tokenCache.email === creds.clientEmail && tokenCache.expiresAt > Date.now() + 60_000) {
    return tokenCache.token;
  }
  const assertion = buildSignedJwt(creds);
  const res = await fetchFn(creds.tokenUri, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const body = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error_description?: string; error?: string };
  if (!res.ok || !body.access_token) {
    throw new Error(body.error_description || body.error || `Google OAuth token HTTP ${res.status}`);
  }
  tokenCache = {
    email: creds.clientEmail,
    token: body.access_token,
    expiresAt: Date.now() + (Number(body.expires_in) || 3600) * 1000,
  };
  return body.access_token;
}

const dateStr = (daysAgo: number) => new Date(Date.now() - daysAgo * 86_400_000).toISOString().slice(0, 10);

async function ga4Query(propertyId: string, token: string, body: Record<string, unknown>, fetchFn: typeof fetch) {
  const cleanId = propertyId.replace(/^properties\//, "").trim();
  const res = await fetchFn(`https://analyticsdata.googleapis.com/v1beta/properties/${encodeURIComponent(cleanId)}:runReport`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json",
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const data = (await res.json().catch(() => ({}))) as {
    rows?: { dimensionValues?: { value?: string }[]; metricValues?: { value?: string }[] }[];
    error?: { message?: string };
  };
  if (!res.ok) throw new Error(data.error?.message || `GA4 Data API HTTP ${res.status}`);
  return data.rows ?? [];
}

export async function fetchGa4Report(
  propertyId: string,
  days: number,
  token: string,
  fetchFn: typeof fetch = fetch
): Promise<Ga4Report> {
  const dateRanges = [{ startDate: `${days}daysAgo`, endDate: "today" }];
  const [summaryRows, pageRows, channelRows, countryRows] = await Promise.all([
    ga4Query(
      propertyId,
      token,
      {
        dateRanges,
        metrics: [
          { name: "activeUsers" },
          { name: "newUsers" },
          { name: "sessions" },
          { name: "screenPageViews" },
          { name: "averageSessionDuration" },
        ],
      },
      fetchFn
    ),
    ga4Query(
      propertyId,
      token,
      {
        dateRanges,
        dimensions: [{ name: "pagePath" }],
        metrics: [{ name: "screenPageViews" }, { name: "activeUsers" }],
        orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }],
        limit: 10,
      },
      fetchFn
    ),
    ga4Query(
      propertyId,
      token,
      {
        dateRanges,
        dimensions: [{ name: "sessionDefaultChannelGroup" }],
        metrics: [{ name: "sessions" }, { name: "activeUsers" }],
        orderBys: [{ metric: { metricName: "sessions" }, desc: true }],
        limit: 8,
      },
      fetchFn
    ),
    ga4Query(
      propertyId,
      token,
      {
        dateRanges,
        dimensions: [{ name: "country" }],
        metrics: [{ name: "activeUsers" }],
        orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }],
        limit: 8,
      },
      fetchFn
    ),
  ]);

  const mv = summaryRows[0]?.metricValues ?? [];
  const num = (v?: string) => Number(v) || 0;

  return {
    ok: true,
    propertyId: propertyId.replace(/^properties\//, "").trim(),
    days,
    summary: {
      activeUsers: Math.round(num(mv[0]?.value)),
      newUsers: Math.round(num(mv[1]?.value)),
      sessions: Math.round(num(mv[2]?.value)),
      pageViews: Math.round(num(mv[3]?.value)),
      avgSessionSeconds: Math.round(num(mv[4]?.value)),
    },
    topPages: pageRows.map(r => ({
      path: r.dimensionValues?.[0]?.value || "/",
      views: Math.round(num(r.metricValues?.[0]?.value)),
      users: Math.round(num(r.metricValues?.[1]?.value)),
    })),
    channels: channelRows.map(r => ({
      channel: r.dimensionValues?.[0]?.value || "(other)",
      sessions: Math.round(num(r.metricValues?.[0]?.value)),
      users: Math.round(num(r.metricValues?.[1]?.value)),
    })),
    countries: countryRows.map(r => ({
      country: r.dimensionValues?.[0]?.value || "(unknown)",
      users: Math.round(num(r.metricValues?.[0]?.value)),
    })),
  };
}

type GscRow = { keys?: string[]; clicks?: number; impressions?: number; ctr?: number; position?: number };

async function gscQuery(siteUrl: string, token: string, body: Record<string, unknown>, fetchFn: typeof fetch) {
  const res = await fetchFn(
    `https://searchconsole.googleapis.com/webmasters/v3/sites/${encodeURIComponent(siteUrl)}/searchAnalytics/query`,
    {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }
  );
  const data = (await res.json().catch(() => ({}))) as { rows?: GscRow[]; error?: { message?: string } };
  if (!res.ok) throw new Error(data.error?.message || `Search Console API HTTP ${res.status}`);
  return data.rows ?? [];
}

export async function fetchGscReport(
  siteUrl: string,
  days: number,
  token: string,
  fetchFn: typeof fetch = fetch
): Promise<GscReport> {
  // GSC data typically lags by ~2 days.
  const startDate = dateStr(days + 2);
  const endDate = dateStr(2);
  const [totalRows, queryRows, pageRows] = await Promise.all([
    gscQuery(siteUrl, token, { startDate, endDate }, fetchFn),
    gscQuery(siteUrl, token, { startDate, endDate, dimensions: ["query"], rowLimit: 15 }, fetchFn),
    gscQuery(siteUrl, token, { startDate, endDate, dimensions: ["page"], rowLimit: 10 }, fetchFn),
  ]);

  const t = totalRows[0];
  return {
    ok: true,
    siteUrl,
    days,
    summary: {
      clicks: Math.round(t?.clicks ?? 0),
      impressions: Math.round(t?.impressions ?? 0),
      ctr: Math.round(((t?.ctr ?? 0) * 100) * 10) / 10,
      position: Math.round((t?.position ?? 0) * 10) / 10,
    },
    topQueries: queryRows.map(r => ({
      query: r.keys?.[0] ?? "",
      clicks: Math.round(r.clicks ?? 0),
      impressions: Math.round(r.impressions ?? 0),
      ctr: Math.round(((r.ctr ?? 0) * 100) * 10) / 10,
      position: Math.round((r.position ?? 0) * 10) / 10,
    })),
    topPages: pageRows.map(r => ({
      page: r.keys?.[0] ?? "",
      clicks: Math.round(r.clicks ?? 0),
      impressions: Math.round(r.impressions ?? 0),
      ctr: Math.round(((r.ctr ?? 0) * 100) * 10) / 10,
      position: Math.round((r.position ?? 0) * 10) / 10,
    })),
  };
}

export async function getGoogleReportingStats(days: number, fetchFn: typeof fetch = fetch): Promise<GoogleReportingResult> {
  const gaPropertyId = getConfigValue("GA_PROPERTY_ID");
  const gscSiteUrl = getConfigValue("GSC_SITE_URL");
  const rawSa = getConfigValue("GOOGLE_REPORTING_SA_JSON");
  const creds = parseServiceAccountJson(rawSa);

  const configured = {
    gaPropertyId: Boolean(gaPropertyId),
    gscSiteUrl: Boolean(gscSiteUrl),
    serviceAccount: Boolean(creds),
    serviceAccountEmail: creds?.clientEmail ?? null,
  };

  if (!creds) {
    return {
      days,
      configured,
      ga4: gaPropertyId && rawSa ? { ok: false, reason: "Service account JSON is invalid." } : null,
      gsc: gscSiteUrl && rawSa ? { ok: false, reason: "Service account JSON is invalid." } : null,
    };
  }

  if (!gaPropertyId && !gscSiteUrl) {
    return { days, configured, ga4: null, gsc: null };
  }

  let token: string;
  try {
    token = await getAccessToken(creds, fetchFn);
  } catch (err) {
    const reason = (err as Error).message || "Could not obtain Google access token.";
    return {
      days,
      configured,
      ga4: gaPropertyId ? { ok: false, reason } : null,
      gsc: gscSiteUrl ? { ok: false, reason } : null,
    };
  }

  const [ga4, gsc] = await Promise.all([
    gaPropertyId
      ? fetchGa4Report(gaPropertyId, days, token, fetchFn).catch(
          (err): ReportingError => ({ ok: false, reason: (err as Error).message || "GA4 query failed." })
        )
      : Promise.resolve(null),
    gscSiteUrl
      ? fetchGscReport(gscSiteUrl, days, token, fetchFn).catch(
          (err): ReportingError => ({ ok: false, reason: (err as Error).message || "Search Console query failed." })
        )
      : Promise.resolve(null),
  ]);

  return { days, configured, ga4, gsc };
}
