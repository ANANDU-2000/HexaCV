/**
 * One run in CloudBrowser, the paid service. Ours is in own.ts; both fill with form.ts.
 */
import type { CloudSettings } from "@shared/cloudApply";
import { getConfigValue } from "../config/runtimeConfig";
import { fillForm, type RunInput, type RunResult } from "./form";

export type { RunInput, RunResult };

const API = "https://production.cloudbrowser.ai/api/v1/Browser";

export type Driver = (input: RunInput) => Promise<RunResult>;

/** This person may use it, and something can fill forms: our own browser, or CloudBrowser with its key. */
export const cloudReady = (settings: CloudSettings, admin = false) =>
  settings.enabled && (admin || settings.who === "everyone") && (settings.provider === "own" || !!cloudKey());

export const cloudKey = () => getConfigValue("CLOUDBROWSER_API_KEY").replace(/^\s*KEY\s*=/i, "").trim();

async function call(path: "Open" | "Close", key: string, body: object): Promise<{ address?: string }> {
  const response = await fetch(`${API}/${path}`, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(path === "Open" ? 40_000 : 10_000),
  });
  // Only the status is logged: the body can carry the session's address.
  if (!response.ok) throw new Error(`CloudBrowser ${path} answered ${response.status}`);
  const text = await response.text();
  return text ? JSON.parse(text) : {};
}

export const runInCloud: Driver = async input => {
  const key = cloudKey();
  if (!key) throw new Error("CloudBrowser key is not set");
  const { default: puppeteer } = await import("puppeteer-core");
  // Stealth is on by default there. The browser is not disguised, and no proxy is used.
  const { address } = await call("Open", key, { headless: false, stealth: false, keepOpen: 120 });
  if (!address) throw new Error("CloudBrowser gave no browser");
  try {
    const browser = await puppeteer.connect({ browserWSEndpoint: /^wss?:/.test(address) ? address : `wss://${address}` });
    try {
      return await fillForm(browser, input);
    } finally {
      await browser.disconnect().catch(() => {});
    }
  } finally {
    await call("Close", key, { address }).catch(error => console.warn("[cloudApply] close failed:", error.message));
  }
};
