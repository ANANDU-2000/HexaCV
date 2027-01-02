/** Our own browser: how it is started, and one run in it. Has no database and no keys. */
import type { Browser, LaunchOptions, Page } from "puppeteer-core";
import { isFormHost, type FormProgress } from "@shared/cloudApply";
import { fillForm, PageDidNotLoad, type RunInput, type RunResult } from "./form";

/** What the queue carries: where to ask for the job, and a pass that works once. */
export type RunTask = { url: string; job: string; token: string };

/** `why` a run failed, when it is known: the page never came, or took too long. */
export type RunReport = { result: RunResult } | { failed: "open" | "run"; why?: "page" | "slow" };

/** A form that takes longer than this is stopped. */
const RUN_MS = 150_000;

/** Our own and Google's internal addresses, which no employer's page has a reason to open. */
export function isInside(host: string): boolean {
  const name = host.replace(/^\[|\]$/g, "").replace(/\.$/, "").toLowerCase();
  if (name.includes(":")) return /^(::|f[cd]|fe[89ab])/.test(name);
  if (/^\d+(\.\d+){3}$/.test(name)) return /^(0|10|127)\.|^169\.254\.|^192\.168\.|^172\.(1[6-9]|2\d|3[01])\.|^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(name);
  return /^(localhost|metadata)$|\.(localhost|internal|local)$/.test(name);
}

export const LAUNCH: LaunchOptions = {
  headless: true,
  args: ["--disable-dev-shm-usage", "--host-resolver-rules=MAP *.internal ~NOTFOUND, MAP metadata ~NOTFOUND"],
};

/** Refuses pages and files from inside addresses, and anything that opens in a new window. */
export async function guard(page: Page, allowed: (host: string) => boolean) {
  page.on("popup", popup => void popup?.close().catch(() => {}));
  await page.setRequestInterception(true);
  page.on("request", request => {
    const url = new URL(request.url());
    const ok = ["data:", "blob:", "about:"].includes(url.protocol) || (/^https?:$/.test(url.protocol) && (allowed(url.hostname) || !isInside(url.hostname)));
    void (ok ? request.continue() : request.abort()).catch(() => {});
  });
}

const post = (task: RunTask, path: "claim" | "step" | "result", body: object, timeout: number) =>
  fetch(`${task.url}/api/browser/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ job: task.job, token: task.token, ...body }),
    signal: AbortSignal.timeout(timeout),
  });

/** The server drops a second report for the same job, so trying again is safe. */
async function report(task: RunTask, body: RunReport) {
  for (let i = 1; ; i++) {
    try {
      // When ours couldn't open, the server fills the form with the other browser before it answers.
      const response = await post(task, "result", body, 115_000);
      if (response.status < 500) return;
      throw new Error(`answered ${response.status}`);
    } catch (error) {
      if (i === 3) return console.warn("[browser] report failed:", (error as Error).message);
      await new Promise(resolve => setTimeout(resolve, 2000));
    }
  }
}

class TookTooLong extends Error {}

export async function runTask(task: RunTask, open: () => Promise<Browser>, allowed = isFormHost): Promise<void> {
  const claimed = await post(task, "claim", {}, 20_000);
  // Taken already, cancelled, or too late.
  if (!claimed.ok) return console.warn("[browser] job not given:", claimed.status);
  const { cv, ...rest } = (await claimed.json()) as Omit<RunInput, "cv"> & { cv: string };

  let browser: Browser;
  try {
    browser = await open();
  } catch (error) {
    console.warn("[browser] did not open:", (error as Error).message.slice(0, 300));
    return report(task, { failed: "open" });
  }
  // In order, and never waited for: the form matters more than the picture of it.
  let telling: Promise<unknown> = Promise.resolve();
  const step = (progress: FormProgress) => void (telling = telling.then(() => post(task, "step", progress, 4000)).catch(() => {}));
  let pressed = false;
  let timer: NodeJS.Timeout | undefined;
  let done: RunReport;
  try {
    const late = new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new TookTooLong("took too long")), RUN_MS)));
    const input = { ...rest, cv: Buffer.from(cv, "base64") };
    done = { result: await Promise.race([fillForm(browser, input, { allowed, pressing: () => (pressed = true), prepare: page => guard(page, allowed), step }), late]) };
  } catch (error) {
    console.warn("[browser] run failed:", (error as Error).message.slice(0, 300));
    done = pressed
      ? { result: { outcome: "unconfirmed", questions: [], challenge: false, cvAttached: true, screenshot: null, note: "Submit was pressed but we lost the page. Look for the employer's email before applying again." } }
      : { failed: "run", ...(error instanceof TookTooLong ? { why: "slow" as const } : error instanceof PageDidNotLoad ? { why: "page" as const } : {}) };
  } finally {
    clearTimeout(timer);
  }
  await Promise.race([browser.close().catch(() => {}), new Promise(resolve => setTimeout(resolve, 5000))]);
  browser.process()?.kill("SIGKILL");
  await report(task, done);
}
