/**
 * Opens live forms in our own browser, fills them with a made-up person, and says how far
 * each one got, how long it took and how much processor time. It never presses Submit.
 *   npx tsx scripts/own-browser-test.mts [part] [parts]
 * CHROME_PATH picks another Chrome.
 */
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import puppeteer from "puppeteer-core";
import { LAUNCH, runTask, type RunReport } from "../server/cloudApply/own";
import { profile, targets } from "./form-targets.mjs";

const [part, parts] = [Number(process.argv[2] ?? 0), Number(process.argv[3] ?? 1)];
const cv = Buffer.from("%PDF-1.4\n% test file only\n%%EOF\n").toString("base64");

const list = (await targets()).filter((_, i) => i % parts === part);
for (const [site, company, url] of list) {
  let report: RunReport | null = null;
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", chunk => (body += chunk));
    req.on("end", () => {
      // submit is always false here.
      if (req.url?.endsWith("/claim")) return res.end(JSON.stringify({ url, cv, fileName: "test-cv.pdf", profile, answers: [], details: [], submit: false }));
      report = JSON.parse(body);
      res.end("{}");
    });
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  const from = Date.now();
  let opened = 0;
  await runTask({ url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, job: "test", token: "test" }, async () => {
    const browser = await puppeteer.launch({ ...LAUNCH, ...(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : { channel: "chrome" }) });
    opened = Date.now() - from;
    return browser;
  });
  server.close();
  const said = report as RunReport | null;
  const r = said && "result" in said ? said.result : null;
  console.log(JSON.stringify({
    site, company, seconds: Math.round((Date.now() - from) / 1000), openMs: opened,
    ...(r ? { cv: r.cvAttached, challenge: r.challenge, left: r.questions.length, picture: Math.round((r.screenshot?.length ?? 0) / 1000), note: r.note } : { failed: said && "failed" in said ? said.failed : "no report" }),
  }));
}
