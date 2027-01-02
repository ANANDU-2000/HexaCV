/** Our own browser against the practice forms, in a real Chrome. Skipped where there is none. */
import { createServer } from "node:http";
import { existsSync } from "node:fs";
import type { AddressInfo } from "node:net";
import puppeteer, { type Browser } from "puppeteer-core";
import { describe, expect, it } from "vitest";
import { isInside, LAUNCH, runTask, type RunReport } from "./cloudApply/own";
import { practiceSite } from "./practiceForms";

const chrome = [
  process.env.CHROME_PATH,
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "/opt/google/chrome/chrome",
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
].find(path => path && existsSync(path));
const local = (host: string) => host === "127.0.0.1";

/** One job, given and reported the way the server does it. */
async function run(path: string, submit: boolean, over: { open?: () => Promise<Browser>; crash?: boolean; oldServer?: boolean; answers?: { label: string; value: string }[] } = {}) {
  const site = await practiceSite();
  let report: RunReport | null = null;
  const steps: { step: string; done?: number; total?: number }[] = [];
  const server = createServer((req, res) => {
    let body = "";
    req.on("data", part => (body += part));
    req.on("end", () => {
      if (req.url === "/api/browser/claim")
        return res.end(JSON.stringify({
          url: `${site.url}/${path}`, cv: Buffer.from("%PDF-1.4 practice").toString("base64"), fileName: "cv.pdf",
          profile: { fullName: "Test Person", email: "test@example.com", phone: "9000000000" }, answers: over.answers ?? [], details: [], submit,
        }));
      if (req.url === "/api/browser/step") {
        steps.push(JSON.parse(body));
        // An older server doesn't know this address.
        res.statusCode = over.oldServer ? 404 : 200;
        return res.end("{}");
      }
      report = JSON.parse(body) as RunReport;
      res.end("{}");
    });
  });
  await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
  let browser: Browser | undefined;
  const open = over.open ?? (async () => (browser = await puppeteer.launch({ ...LAUNCH, executablePath: chrome })));
  if (over.crash) site.onCrash = () => void browser?.process()?.kill("SIGKILL");
  await runTask({ url: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, job: "j", token: "t" }, open, local);
  server.close();
  await site.close();
  const got = report as RunReport | null;
  return { steps, sent: site.sent, report: got, result: got && "result" in got ? got.result : null };
}

describe("inside addresses", () => {
  it("are told apart from public ones", () => {
    for (const host of ["localhost", "127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.100.1.1", "metadata.google.internal", "metadata", "[::1]", "[fd00::1]", "[::ffff:a9fe:a9fe]"]) {
      expect(isInside(host), host).toBe(true);
    }
    for (const host of ["jobs.lever.co", "172.32.0.1", "8.8.8.8", "100.news.com", "10.example.com", "fdic.gov"]) expect(isInside(host), host).toBe(false);
  });
});

describe.skipIf(!chrome)("practice forms", () => {
  it.concurrent("fills a normal form and sends nothing", async () => {
    const { result, sent } = await run("normal", false);
    expect(result).toMatchObject({ outcome: "filled", questions: [], challenge: false, cvAttached: true });
    expect(result?.screenshot?.length).toBeGreaterThan(1000);
    expect(sent).toEqual([]);
  });

  it.concurrent("sends once when told to", async () => {
    const { result, sent } = await run("normal", true);
    expect(result?.outcome).toBe("sent");
    expect(sent).toHaveLength(1);
    for (const text of ["Test Person", "test@example.com", "9000000000", "%PDF-1.4 practice"]) expect(sent[0].body).toContain(text);
  });

  it.concurrent("says each step as it starts it", async () => {
    const { steps } = await run("normal", true);
    expect(steps.map(s => s.step).filter((s, i, all) => s !== all[i - 1])).toEqual(["open", "cv", "answers", "check", "send"]);
    const read = steps.filter(s => s.step === "answers").at(-1)!;
    expect(read.total).toBeGreaterThan(0);
    expect(read.done).toBeLessThanOrEqual(read.total!);
  });

  it.concurrent("fills all the same when the server doesn't know about steps", async () => {
    expect((await run("normal", false, { oldServer: true })).result?.outcome).toBe("filled");
  });

  it.concurrent("asks for a missing answer and does not send", async () => {
    const { result, sent } = await run("question", true);
    expect(result).toMatchObject({ outcome: "filled", questions: [{ label: "Why do you want this job?" }] });
    expect(sent).toEqual([]);
  });

  it.concurrent("sees required questions whose star is only styling, and Yes or No buttons", async () => {
    const { result, sent } = await run("styled", true);
    expect(result?.questions).toEqual([
      { label: "Do you need a visa?", type: "radio", options: ["Yes", "No"] },
      { label: "I certify that my answers are true", type: "checkbox", options: ["Yes"] },
      { label: "When can you start?", type: "date", options: [] },
    ]);
    expect(sent).toEqual([]);
  });

  it.concurrent("presses No for a No, and sends only then", async () => {
    const answers = [{ label: "Do you need a visa?", value: "No" }, { label: "I certify that my answers are true", value: "Yes" }, { label: "When can you start?", value: "2099-02-01" }];
    const { result, sent } = await run("styled", true, { answers });
    expect(result).toMatchObject({ outcome: "sent", questions: [] });
    expect(sent[0].body).toContain("visa:No;");
    expect(sent[0].body).toMatch(/name="agree"/);
    expect(sent[0].body).toContain("02/01/2099");
    expect(sent[0].body).not.toMatch(/arabic/);
  });

  it.concurrent("never puts a length of time, or a day that has passed, in a date box", async () => {
    for (const value of ["15 days", "2020-02-01"]) {
      const { result, sent } = await run("styled", true, { answers: [{ label: "When can you start?", value }] });
      expect(result?.questions.map(q => q.label)).toContain("When can you start?");
      expect(sent).toEqual([]);
    }
  });

  it.concurrent("never calls it sent when the site asks for an emailed code", async () => {
    const { result, sent } = await run("otp", true);
    expect(result).toMatchObject({ outcome: "unconfirmed", stop: "code" });
    expect(sent.map(s => s.to)).toEqual(["send-code"]);
  });

  it.concurrent("leaves a sign-in page alone", async () => {
    const { result, sent } = await run("login", true);
    expect(result).toMatchObject({ outcome: "filled", cvAttached: false, stop: "signin" });
    expect(sent).toEqual([]);
  });

  it.concurrent("does not touch a CAPTCHA", async () => {
    const { result, sent } = await run("captcha", true);
    expect(result).toMatchObject({ outcome: "filled", challenge: true, stop: "captcha" });
    expect(sent).toEqual([]);
  });

  it.concurrent("stops at a CAPTCHA that comes only after Submit", async () => {
    const { result, sent } = await run("check", true);
    expect(result).toMatchObject({ outcome: "filled", challenge: true, stop: "captcha" });
    expect(sent).toHaveLength(1);
  });

  it.concurrent("says so when the site did not accept the form", async () => {
    const { result, sent } = await run("refused", true);
    expect(result).toMatchObject({ outcome: "filled", stop: "refused" });
    expect(sent).toHaveLength(1);
  });

  it.concurrent("sees a closed job", async () => {
    expect((await run("closed", true)).result).toMatchObject({ stop: "closed", cvAttached: false });
  });

  it.concurrent("gives up on a page that never loads", async () => {
    expect((await run("slow", true)).report).toMatchObject({ failed: "run" });
  });

  it.concurrent("says unconfirmed when the site says nothing", async () => {
    const { result, sent } = await run("silent", true);
    expect(result).toMatchObject({ outcome: "unconfirmed", stop: "unsure" });
    expect(sent).toHaveLength(1);
  });

  it.concurrent("says unconfirmed when the browser dies after Submit", async () => {
    const { result, sent } = await run("crash", true, { crash: true });
    expect(result?.outcome).toBe("unconfirmed");
    expect(sent).toHaveLength(1);
  });

  it.concurrent("cannot reach inside addresses", async () => {
    const { sent } = await run("inside", true);
    expect(sent[0].body).toContain("blocked,blocked,blocked");
  });
});

it("reports when the browser can't open", async () => {
  const { report, sent } = await run("normal", true, { open: async () => { throw new Error("no browser"); } });
  expect(report).toMatchObject({ failed: "open" });
  expect(sent).toEqual([]);
});
