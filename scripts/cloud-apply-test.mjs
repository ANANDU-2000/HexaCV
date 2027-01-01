// Fills live application forms with made-up details and reports how far each one gets. It never clicks Submit.
// node scripts/cloud-apply-test.mjs --local   uses the Chrome on this computer
// node scripts/cloud-apply-test.mjs           uses CloudBrowser (key in CLOUDBROWSER_API_KEY or the secrets folder)
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import puppeteer from "puppeteer-core";

const local = process.argv.includes("--local");
const API = "https://production.cloudbrowser.ai/api/v1/Browser";
const filler = readFileSync(new URL("../extension/content.js", import.meta.url), "utf8");
const json = async url => (await fetch(url, { signal: AbortSignal.timeout(20_000) })).json();
const inIndia = place => /india|bengaluru|bangalore|hyderabad|pune|mumbai|chennai|gurugram|noida|delhi/i.test(place || "");

async function targets() {
  const list = [];
  for (const board of ["groww", "druva", "sigmoid", "payoneer", "inmobi"]) {
    const job = (await json(`https://boards-api.greenhouse.io/v1/boards/${board}/jobs`)).jobs?.find(j => inIndia(j.location?.name));
    if (job) list.push(["Greenhouse", board, `https://job-boards.greenhouse.io/embed/job_app?for=${board}&token=${job.id}`]);
  }
  for (const board of ["paytm", "meesho", "cred", "acceldata"]) {
    const job = (await json(`https://api.lever.co/v0/postings/${board}?mode=json`)).find?.(j => inIndia(j.categories?.location));
    if (job) list.push(["Lever", board, `${job.hostedUrl}/apply`]);
  }
  for (const board of ["sarvam", "atlan", "composio"]) {
    const job = (await json(`https://api.ashbyhq.com/posting-api/job-board/${board}`)).jobs?.[0];
    if (job) list.push(["Ashby", board, `${job.jobUrl}/application`]);
  }
  return list;
}

const profile = {
  fullName: "Test Candidate", email: "test@example.com", phone: "9000000000", city: "Bengaluru",
  linkedin: "https://example.com/in/test", github: "https://example.com/gh", portfolio: "https://example.com",
  currentRole: "Developer", yearsExperience: "2", expectedCtc: "600000", noticePeriod: "30 days", coverLetter: "Test only.",
};

/** Puts a one-page dummy PDF on the CV upload field, the way a person picking a file would. */
function attachDummyCv() {
  const inputs = [...document.querySelectorAll("input[type=file]")];
  const about = el => `${el.id} ${el.name} ${el.closest("div,fieldset,label")?.parentElement?.textContent || ""}`.toLowerCase();
  const input = inputs.find(el => /resume|\bcv\b/.test(about(el))) || inputs[0];
  if (!input) return false;
  const files = new DataTransfer();
  files.items.add(new File(["%PDF-1.4\n% test file only\n%%EOF\n"], "test-cv.pdf", { type: "application/pdf" }));
  input.files = files.files;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
  return input.files.length === 1 || /test-cv\.pdf/.test(document.body.innerText);
}

/** What a person would still face. A challenge that only appears on Submit cannot be seen here. */
function inspect(values) {
  const result = window.__hexacvRunFill(values);
  const shown = el => { const box = el.getBoundingClientRect(); return box.width > 60 && box.height > 40 && getComputedStyle(el).visibility !== "hidden"; };
  const challengeShown = [...document.querySelectorAll('iframe[src*="recaptcha"],iframe[src*="hcaptcha"],iframe[src*="turnstile"]')]
    .some(frame => shown(frame) && !frame.closest(".grecaptcha-badge"));
  return {
    filled: result.fieldCount,
    left: result.left.length,
    fields: document.querySelectorAll("input,textarea,select").length,
    captchaOnPage: !!document.querySelector('[data-sitekey],.g-recaptcha,.h-captcha,script[src*="captcha"]'),
    challengeShown,
    blocked: /access denied|verify you are (a )?human|are you a robot|just a moment/i.test(document.body.innerText.slice(0, 1500)),
    ask: result.left.filter(f => f.why !== "file").map(f => f.label).slice(0, 4),
  };
}

async function cloud(path, key, body) {
  const response = await fetch(`${API}/${path}`, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(90_000),
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`CloudBrowser ${path} answered ${response.status}: ${text.slice(0, 200)}`);
  return text ? JSON.parse(text) : {};
}

function apiKey() {
  if (process.env.CLOUDBROWSER_API_KEY) return process.env.CLOUDBROWSER_API_KEY.trim();
  const file = join(homedir(), ".hexacv-secrets", "cloudbrowser.key");
  try { return readFileSync(file, "utf8").replace(/^﻿/, "").replace(/^\s*KEY\s*=/i, "").trim(); }
  catch { throw new Error(`Save your CloudBrowser key in ${file} first.`); }
}

const started = Date.now();
let browser, key, address;
try {
  if (local) {
    browser = await puppeteer.launch({ channel: "chrome", headless: true });
  } else {
    key = apiKey();
    // Stealth is on by default there. We do not disguise the browser, and use no proxy.
    const opened = await cloud("Open", key, { headless: false, stealth: false, keepOpen: 300 });
    address = opened.address;
    if (!address) throw new Error(`CloudBrowser gave no browser: ${JSON.stringify(opened).slice(0, 200)}`);
    browser = await puppeteer.connect({ browserWSEndpoint: /^wss?:/.test(address) ? address : `wss://${address}` });
  }

  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 900 });
  const results = [];
  for (const [site, company, url] of await targets()) {
    const from = Date.now();
    try {
      await page.goto(url, { waitUntil: "networkidle2", timeout: 30_000 }).catch(() => {});
      await new Promise(r => setTimeout(r, 2000));
      const attached = await page.evaluate(attachDummyCv);
      await new Promise(r => setTimeout(r, 3000));
      await page.evaluate(filler);
      const seen = await page.evaluate(inspect, profile);
      const clean = seen.fields > 2 && attached && !seen.challengeShown && !seen.blocked;
      results.push(clean);
      console.log(site, company, JSON.stringify({ clean, attached, ...seen, seconds: Math.round((Date.now() - from) / 1000) }));
    } catch (error) {
      results.push(false);
      console.log(site, company, "failed:", error.message.slice(0, 160));
    }
  }
  const good = results.filter(Boolean).length;
  console.log(`\nClean: ${good} of ${results.length}. Total ${Math.round((Date.now() - started) / 1000)} s. Nothing was submitted.`);
} finally {
  if (browser) await (local ? browser.close() : browser.disconnect()).catch(() => {});
  if (address) await cloud("Close", key, { address }).catch(error => console.log("Close failed:", error.message));
}
