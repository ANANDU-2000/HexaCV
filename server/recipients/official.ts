/**
 * Whether a company's own hiring page asks for applications at an address. Only
 * the site on the address's own domain is read, and only public https pages.
 */
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { hashOf, htmlToText } from "../jobs/normalize";
import { getStore } from "../store";
import { findEmails } from ".";

export type OfficialDeps = {
  fetch?: typeof fetch;
  /** The addresses a host name points to. */
  resolve?: (host: string) => Promise<string[]>;
};

export type OfficialPage = { url: string; sentence: string };

const CHECKS = "recipientChecks";
const RECHECK_MS = 30 * 86_400_000;
const MAX_PAGE = 500_000;
const MAX_PAGES = 4;

/** Mail providers and the parks themselves have no hiring page of the company's. */
const NOT_A_COMPANY =
  /^(gmail|googlemail|yahoo|ymail|outlook|hotmail|live|msn|rediffmail|rediff|icloud|me|proton|protonmail|aol|zoho|zohomail|infopark|infoparks|technopark|cyberpark)\./;

const PRIVATE_V4 = /^(0|10|127)\.|^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|^169\.254\.|^172\.(1[6-9]|2\d|3[01])\.|^192\.168\.|^(22[4-9]|2[3-5]\d)\./;

export function isPublicAddress(address: string): boolean {
  if (isIP(address) === 4) return !PRIVATE_V4.test(address);
  // Global unicast IPv6 only, which leaves out loopback, link-local and mapped addresses.
  return isIP(address) === 6 && /^[23]/.test(address);
}

const resolveHost = async (host: string) => (await lookup(host, { all: true })).map(a => a.address);

/** Read at most `maxBytes` UTF-8 bytes from a response body without buffering unbounded payloads. */
async function readLimitedText(response: Response, maxBytes: number): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) return (await response.text()).slice(0, maxBytes);
  const decoder = new TextDecoder("utf-8", { fatal: false });
  let total = 0;
  let text = "";
  try {
    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      const room = maxBytes - total;
      const chunk = value.byteLength > room ? value.subarray(0, room) : value;
      total += chunk.byteLength;
      text += decoder.decode(chunk, { stream: total < maxBytes });
    }
  } finally {
    await reader.cancel().catch(() => {});
  }
  return text;
}

async function publicPage(url: URL, domain: string, deps: OfficialDeps): Promise<{ url: string; html: string } | null> {
  for (let hop = 0; hop < 4; hop++) {
    const host = url.hostname.toLowerCase();
    const sameSite = host === domain || host.endsWith(`.${domain}`);
    if (url.protocol !== "https:" || url.port || url.username || url.password || !sameSite) return null;
    const addresses = await (deps.resolve ?? resolveHost)(host);
    if (!addresses.length || !addresses.every(isPublicAddress)) return null;
    const response = await (deps.fetch ?? fetch)(url.toString(), { redirect: "manual", signal: AbortSignal.timeout(10_000) });
    const next = response.status >= 300 && response.status < 400 ? response.headers.get("location") : null;
    if (next) {
      url = new URL(next, url);
      continue;
    }
    if (!response.ok || !/text\/html/i.test(response.headers.get("content-type") ?? "")) return null;
    return { url: url.toString(), html: await readLimitedText(response, MAX_PAGE) };
  }
  return null;
}

/** The page as a reader sees it, with each mail link's address written after its words. */
const pageText = (html: string) =>
  htmlToText(
    html
      .replace(/\s*\n\s*/g, " ")
      .replace(/<a\b[^>]*href=["']mailto:([^"'?]+)[^>]*>([\s\S]*?)<\/a>/gi, (_, address: string, words: string) =>
        words.includes(address) ? words : `${words} ${address}`
      )
  );

const HIRING_LINK = /career|jobs?\b|join|hiring|vacanc|opening|work-with/i;

async function lookAt(email: string, domain: string, deps: OfficialDeps): Promise<OfficialPage | null> {
  const read = (path: string) =>
    publicPage(new URL(path, `https://${domain}/`), domain, deps).catch(() => null);
  const home = (await read("/")) ?? (await read(`https://www.${domain}/`));
  const links = Array.from(home?.html.matchAll(/<a\b[^>]*href=["']([^"'#]+)["']/gi) ?? [], m => m[1])
    .filter(href => HIRING_LINK.test(href) && !/^mailto:|^tel:/i.test(href));
  const paths = Array.from(new Set(links.length ? links : ["/careers", "/career"])).slice(0, MAX_PAGES - 1);

  const pages = [home, ...(await Promise.all(paths.map(path => read(home ? new URL(path, home.url).toString() : path))))];
  for (const page of pages) {
    if (!page) continue;
    const found = findEmails(pageText(page.html)).emails.find(e => e.email === email);
    if (found) return { url: page.url, sentence: found.context };
  }
  return null;
}

/** The answer for an address is kept for a month. `fresh` says a site was read just now. */
export async function officialHiringPage(
  email: string,
  deps: OfficialDeps = {},
  now = new Date()
): Promise<{ page: OfficialPage | null; fresh: boolean }> {
  const domain = email.split("@")[1]?.toLowerCase() ?? "";
  if (!/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(domain) || NOT_A_COMPANY.test(domain)) return { page: null, fresh: false };
  const id = hashOf(email.toLowerCase());
  const saved = await getStore().get<{ page: OfficialPage | null; checkedAt: string }>(CHECKS, id);
  if (saved && now.getTime() - Date.parse(saved.checkedAt) < RECHECK_MS) return { page: saved.page, fresh: false };

  const page = await lookAt(email.toLowerCase(), domain, deps);
  await getStore().set(CHECKS, id, { email: email.toLowerCase(), page, checkedAt: now.toISOString() });
  return { page, fresh: true };
}
