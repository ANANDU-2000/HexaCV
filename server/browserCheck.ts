/**
 * A one-time check of our own browser on Google Cloud. It runs once at the minute the
 * build was given, has no web address, and writes what it saw to the log.
 * It fills live forms with a made-up person and never presses Submit.
 */
import { onSchedule } from "firebase-functions/v2/scheduler";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { profile, targets } from "../scripts/form-targets.mjs";
import { openChrome } from "./browserOpen";
import { guard, runTask, type RunReport } from "./cloudApply/own";
import { practiceSite } from "./practiceForms";

export { fillForm } from "./browserWorker";

const say = (name: string, data: object) => console.log(`[check] ${name} ${JSON.stringify(data)}`);
const why = (error: unknown) => (error as Error).message.replace(/\s+/g, " ").slice(0, 300);
const cv = Buffer.from("%PDF-1.4\n% test file only\n%%EOF\n").toString("base64");

async function fill(name: string, url: string, extra: string[], allowed?: (host: string) => boolean) {
  let report: RunReport | null = null;
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", chunk => (body += chunk));
    req.on("end", () => {
      // submit is always false here.
      if (req.url?.endsWith("/claim")) return res.end(JSON.stringify({ url, cv, fileName: "test-cv.pdf", profile, answers: [], details: [], submit: false }));
      report = JSON.parse(body) as RunReport;
      res.end("{}");
    });
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const from = Date.now();
  let openMs = 0;
  const open = async () => {
    const browser = await openChrome(extra);
    openMs = Date.now() - from;
    return browser;
  };
  await runTask({ url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, job: "check", token: "check" }, open, allowed);
  server.close();
  const said = report as RunReport | null;
  const r = said && "result" in said ? said.result : null;
  say(name, {
    seconds: Math.round((Date.now() - from) / 1000),
    openMs,
    ...(r ? { cv: r.cvAttached, challenge: r.challenge, left: r.questions.length, picture: Math.round((r.screenshot?.length ?? 0) / 1000), note: r.note } : { failed: said && "failed" in said ? said.failed : "no report" }),
  });
}

/** What this identity and a page in the browser can reach. Both should be refused. */
async function reach(extra: string[]) {
  const meta = "http://metadata.google.internal/computeMetadata/v1";
  const headers = { "Metadata-Flavor": "Google" };
  const ask = async (path: string) => (await fetch(`${meta}/${path}`, { headers })).text();
  const { access_token } = JSON.parse(await ask("instance/service-accounts/default/token"));
  const database = await fetch(`https://firestore.googleapis.com/v1/projects/${await ask("project/project-id")}/databases/(default)/documents/browserCheck/none`, {
    headers: { authorization: `Bearer ${access_token}` },
  });
  say("identity", { email: await ask("instance/service-accounts/default/email"), databaseAnswer: database.status });

  const browser = await openChrome(extra);
  const page = await browser.newPage();
  await guard(page, () => false);
  await page.goto("https://example.com/", { timeout: 20_000 });
  const inside = (await page.evaluate(`Promise.all(["http://169.254.169.254/", "http://metadata.google.internal/"].map(u => fetch(u, { mode: "no-cors" }).then(() => "open", () => "blocked")))`)) as string[];
  const direct = await page.goto("http://169.254.169.254/", { timeout: 10_000 }).then(() => "open", () => "blocked");
  say("inside addresses", { inside, direct });
  await browser.close();
}

export const browserCheck = onSchedule(
  {
    schedule: process.env.BROWSER_CHECK_AT || "0 0 31 12 *",
    timeZone: "Asia/Kolkata",
    region: "asia-south1",
    memory: "2GiB",
    cpu: 1,
    timeoutSeconds: 900,
    maxInstances: 1,
    retryCount: 0,
    // In full: the scheduler refuses the short form.
    serviceAccount: "hexa-browser@hexacv.iam.gserviceaccount.com",
  },
  async () => {
    let extra: string[] = [];
    try {
      const browser = await openChrome();
      say("sandbox", { works: true, version: await browser.version() });
      await browser.close();
    } catch (error) {
      extra = ["--no-sandbox"];
      say("sandbox", { works: false, why: why(error) });
    }
    await reach(extra).catch(error => say("reach", { failed: why(error) }));
    const site = await practiceSite();
    for (const name of ["normal", "question", "captcha", "login"]) await fill(`practice ${name}`, `${site.url}/${name}`, extra, host => host === "127.0.0.1").catch(error => say(name, { failed: why(error) }));
    await site.close();
    for (const [board, company, url] of await targets()) await fill(`${board} ${company}`, url, extra).catch(error => say(company, { failed: why(error) }));
    say("done", { peakMB: Math.round(process.resourceUsage().maxRSS / 1024) });
  }
);
