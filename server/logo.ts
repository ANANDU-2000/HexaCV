/**
 * Company and job site logos, fetched here so the visitor's browser never tells a
 * third party which companies they look at. Only the domain is sent on.
 */
import type { Express } from "express";
import { isDomain } from "@shared/brand";

const DAY = 86_400;
const MAX_BYTES = 200_000;
const TYPES = /^image\/(png|jpeg|webp|gif|x-icon|vnd\.microsoft\.icon)\b/;

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export async function fetchLogo(domain: string, get: Fetch = fetch): Promise<{ type: string; bytes: Buffer } | null> {
  if (!isDomain(domain)) return null;
  try {
    const answer = await get(`https://www.google.com/s2/favicons?domain=${domain}&sz=128`, { signal: AbortSignal.timeout(5000) });
    const type = answer.headers.get("content-type") ?? "";
    // 404 carries a plain globe, which is no company's logo.
    if (!answer.ok || !TYPES.test(type)) return null;
    const bytes = Buffer.from(await answer.arrayBuffer());
    return bytes.length && bytes.length <= MAX_BYTES ? { type, bytes } : null;
  } catch {
    return null;
  }
}

export function registerLogos(app: Express, get?: Fetch) {
  app.get("/api/logo/:domain", async (req, res) => {
    const logo = await fetchLogo(String(req.params.domain).toLowerCase(), get);
    if (!logo) {
      res.setHeader("Cache-Control", `public, max-age=${DAY}`);
      res.status(404).end();
      return;
    }
    res.setHeader("Cache-Control", `public, max-age=${30 * DAY}, immutable`);
    res.setHeader("Content-Type", logo.type);
    res.end(logo.bytes);
  });
}
