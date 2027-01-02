/**
 * Our own browser on Google Cloud: a separate deploy from the server, run by a
 * queue only. It has its own identity with no access to the database or secrets,
 * and gets one form's details with a pass that works once.
 */
import { onTaskDispatched } from "firebase-functions/v2/tasks";
import type { Browser } from "puppeteer-core";
import { LAUNCH, runTask, type RunTask } from "./cloudApply/own";

async function open(): Promise<Browser> {
  // Comes with its own Chrome. Only this deploy has the package.
  const { default: puppeteer } = await import("puppeteer" as string);
  return puppeteer.launch(LAUNCH);
}

export const fillForm = onTaskDispatched<RunTask>(
  {
    region: "asia-south1",
    memory: "2GiB",
    cpu: 1,
    timeoutSeconds: 300,
    // One form in each browser, and a cap on the bill.
    concurrency: 1,
    maxInstances: 5,
    rateLimits: { maxConcurrentDispatches: 5 },
    // Never a second try: the first may have pressed Submit.
    retryConfig: { maxAttempts: 1 },
    serviceAccount: "hexa-browser@",
  },
  request => runTask(request.data, open)
);
