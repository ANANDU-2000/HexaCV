import { generateKeyPairSync } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildSignedJwt,
  clearGoogleReportingTokenCache,
  getGoogleReportingStats,
  parseServiceAccountJson,
} from "./admin/googleReporting";
import { clearRuntimeConfigCache } from "./config/runtimeConfig";

function makeTestSa() {
  const { privateKey } = generateKeyPairSync("rsa", {
    modulusLength: 2048,
    privateKeyEncoding: { type: "pkcs8", format: "pem" },
    publicKeyEncoding: { type: "spki", format: "pem" },
  });
  return JSON.stringify({
    type: "service_account",
    client_email: "reporter@hexacv.iam.gserviceaccount.com",
    private_key: privateKey,
    token_uri: "https://oauth2.googleapis.com/token",
  });
}

describe("Google Reporting (GA4 + Search Console)", () => {
  beforeEach(() => {
    delete process.env.GA_PROPERTY_ID;
    delete process.env.GSC_SITE_URL;
    delete process.env.GOOGLE_REPORTING_SA_JSON;
    clearRuntimeConfigCache();
    clearGoogleReportingTokenCache();
  });

  it("returns unconfigured state with zero fabricated metrics when env is empty", async () => {
    const result = await getGoogleReportingStats(28);
    expect(result.configured.serviceAccount).toBe(false);
    expect(result.configured.gaPropertyId).toBe(false);
    expect(result.configured.gscSiteUrl).toBe(false);
    expect(result.ga4).toBeNull();
    expect(result.gsc).toBeNull();
  });

  it("rejects malformed service account JSON or untrusted token_uri", () => {
    expect(parseServiceAccountJson("not-json")).toBeNull();
    expect(parseServiceAccountJson(JSON.stringify({ client_email: "x@y.com" }))).toBeNull();
    expect(
      parseServiceAccountJson(
        JSON.stringify({
          client_email: "x@y.com",
          private_key: "-----BEGIN PRIVATE KEY-----\nabc\n-----END PRIVATE KEY-----",
          token_uri: "https://evil.example/token",
        })
      )
    ).toBeNull();
  });

  it("signs an RS256 JWT and parses real GA4 + GSC API responses", async () => {
    const sa = makeTestSa();
    const creds = parseServiceAccountJson(sa)!;
    const jwt = buildSignedJwt(creds, 1_700_000_000);
    expect(jwt.split(".")).toHaveLength(3);

    process.env.GA_PROPERTY_ID = "123456789";
    process.env.GSC_SITE_URL = "sc-domain:hexacv.online";
    process.env.GOOGLE_REPORTING_SA_JSON = sa;

    const mockFetch = vi.fn(async (url: string | URL) => {
      const target = String(url);
      if (target === "https://oauth2.googleapis.com/token") {
        return new Response(JSON.stringify({ access_token: "ya29.test", expires_in: 3600 }), { status: 200 });
      }
      if (target.includes("analyticsdata.googleapis.com")) {
        return new Response(
          JSON.stringify({
            rows: [
              {
                dimensionValues: [{ value: "/pricing" }],
                metricValues: [
                  { value: "42" },
                  { value: "15" },
                  { value: "60" },
                  { value: "120" },
                  { value: "185" },
                ],
              },
            ],
          }),
          { status: 200 }
        );
      }
      if (target.includes("searchconsole.googleapis.com")) {
        return new Response(
          JSON.stringify({
            rows: [{ keys: ["hexacv"], clicks: 18, impressions: 320, ctr: 0.05625, position: 4.32 }],
          }),
          { status: 200 }
        );
      }
      return new Response("Not found", { status: 404 });
    }) as unknown as typeof fetch;

    const result = await getGoogleReportingStats(28, mockFetch);
    expect(result.configured.serviceAccountEmail).toBe("reporter@hexacv.iam.gserviceaccount.com");
    expect(result.ga4).toMatchObject({
      ok: true,
      propertyId: "123456789",
      summary: { activeUsers: 42, newUsers: 15, sessions: 60, pageViews: 120, avgSessionSeconds: 185 },
    });
    expect(result.gsc).toMatchObject({
      ok: true,
      siteUrl: "sc-domain:hexacv.online",
      summary: { clicks: 18, impressions: 320, ctr: 5.6, position: 4.3 },
    });
  });

  it("isolates GA4 failure without breaking GSC results", async () => {
    process.env.GA_PROPERTY_ID = "123456789";
    process.env.GSC_SITE_URL = "sc-domain:hexacv.online";
    process.env.GOOGLE_REPORTING_SA_JSON = makeTestSa();

    const mockFetch = vi.fn(async (url: string | URL) => {
      const target = String(url);
      if (target === "https://oauth2.googleapis.com/token") {
        return new Response(JSON.stringify({ access_token: "ya29.test", expires_in: 3600 }), { status: 200 });
      }
      if (target.includes("analyticsdata.googleapis.com")) {
        return new Response(JSON.stringify({ error: { message: "Property access denied" } }), { status: 403 });
      }
      return new Response(
        JSON.stringify({ rows: [{ keys: ["resume"], clicks: 7, impressions: 100, ctr: 0.07, position: 8.1 }] }),
        { status: 200 }
      );
    }) as unknown as typeof fetch;

    const result = await getGoogleReportingStats(7, mockFetch);
    expect(result.ga4).toEqual({ ok: false, reason: "Property access denied" });
    expect(result.gsc).toMatchObject({ ok: true, summary: { clicks: 7, impressions: 100 } });
  });
});
