/**
 * Fast Apply: opens the jobs the person started, one at a time, and lets the
 * page script fill them. It never presses Submit. The list and CV are kept in
 * memory only and are gone when the browser closes.
 */
const ALL_SITES = { origins: ["https://*/*"] };
/** Companies send people here from their own site, so a form here is the job's. */
const FORM_SITES = /(^|\.)(greenhouse\.io|lever\.co|ashbyhq\.com|smartrecruiters\.com|workable\.com|myworkdayjobs\.com|zohorecruit\.(com|in)|successfactors\.(com|eu)|sapsf\.(com|eu)|freshteam\.com|keka\.com|darwinbox\.in|bamboohr\.com|recruitee\.com|teamtailor\.com|breezy\.hr|jobvite\.com|icims\.com|oraclecloud\.com)$/i;
/** Accounts get blocked there for automated filling. */
const PORTALS = /(^|\.)(linkedin\.com|naukri\.com|indeed\.(com|co\.in)|foundit\.in|shine\.com|glassdoor\.(com|co\.in)|internshala\.com|jooble\.org|adzuna\.(in|com))$/i;
const LONG_ENDINGS = /\.(co|com|org|net|ac|gov)\.[a-z]{2}$/;

const site = host => host.split(".").slice(LONG_ENDINGS.test(host) ? -3 : -2).join(".");
const hostOf = url => { try { return new URL(url).hostname; } catch { return ""; } };
const isPortal = host => PORTALS.test(host);
const belongs = (host, job) => !isPortal(host) && (site(host) === site(hostOf(job.url)) || FORM_SITES.test(host));

const load = async () => (await chrome.storage.session.get("line")).line ?? null;
const save = line => chrome.storage.session.set({ line });
/** Submitted, and not yet written down by HexaCV. Kept until it is. */
const waiting = async () => (await chrome.storage.local.get("submitted")).submitted ?? [];

async function tellHexa() {
  for (const tab of await chrome.tabs.query({ url: chrome.runtime.getManifest().content_scripts[0].matches })) {
    chrome.tabs.sendMessage(tab.id, { type: "changed" }).catch(() => {});
  }
}

async function showPage(path) {
  await chrome.tabs.create({ url: chrome.runtime.getURL(path) });
}

/** Opens the job the line is at, in the same tab each time. */
async function openJob(line) {
  const job = line.jobs[line.at];
  line.allowed = false;
  line.touched = false;
  if (!job) {
    line.over = true;
    await save(line);
    await tellHexa();
    return showPage("start.html");
  }
  const tab = line.tabId && (await chrome.tabs.get(line.tabId).catch(() => null));
  // Saved before the page loads, so its first "complete" finds the right job.
  if (tab) {
    await save(line);
    await chrome.tabs.update(tab.id, { url: job.url, active: true });
  } else {
    const opened = await chrome.tabs.create({ url: "about:blank" });
    line.tabId = opened.id;
    await save(line);
    await chrome.tabs.update(opened.id, { url: job.url });
  }
  await tellHexa();
}

async function begin() {
  const line = await load();
  if (!line || line.started) return;
  if (!(await chrome.permissions.contains(ALL_SITES))) return showPage("start.html");
  line.started = true;
  await openJob(line);
}

const https = url => { try { return new URL(url).protocol === "https:" && !isPortal(new URL(url).hostname); } catch { return false; } };

async function start(kit) {
  const jobs = (Array.isArray(kit?.jobs) ? kit.jobs : []).filter(job => job && typeof job.id === "string" && https(job.url)).slice(0, 50);
  if (!jobs.length) return;
  const old = await load();
  await save({ jobs, cvs: kit.cvs ?? {}, profile: kit.profile ?? {}, saved: kit.saved ?? [], notKept: kit.notKept ?? "", at: 0, done: 0, tabId: old?.tabId ?? null, started: false, over: false, allowed: false, touched: false });
  await begin();
}

/** What the page script needs for the job in this tab. */
async function pageKit(line, host) {
  const job = line.jobs[line.at];
  return {
    at: line.at, count: line.jobs.length, title: job.title, company: job.company,
    host, fill: belongs(host, job) || (line.allowed === site(host) && !isPortal(host)),
    profile: line.profile, before: !!line.touched, answers: job.answers, saved: line.saved, cv: line.cvs[job.cv],
  };
}

async function inject(tabId) {
  const line = await load();
  if (!line?.started || line.over || line.tabId !== tabId) return;
  const tab = await chrome.tabs.get(tabId).catch(() => null);
  if (!tab || !https(tab.url)) return;
  await chrome.scripting.executeScript({ target: { tabId, allFrames: true }, files: ["content.js", "inPage.js", "fast.js"] }).catch(() => {});
}

/** On to the next one, unless the page that asked has already been left. */
async function move(line, at, sent, answers = []) {
  if (line.at !== at || line.over) return;
  const job = line.jobs[at];
  if (sent) {
    // Only what can be used on the next form is kept or sent: nothing private, and nothing right for this company alone.
    const never = new RegExp(line.notKept || ".", "i");
    const name = job.company.toLowerCase().split(/[^a-z0-9]+/).find(w => w.length > 2) ?? job.company.toLowerCase();
    const general = answers.filter(a => a.value.length <= 200 && !never.test(a.label) && !a.label.toLowerCase().includes(name) && !/\b(this (role|job|position|company)|here|for us|with us|our (company|team))\b/i.test(a.label));
    const all = (await waiting()).filter(w => w.id !== job.id);
    await chrome.storage.local.set({ submitted: [...all, { id: job.id, answers: general.slice(0, 40) }] });
    line.done += 1;
    line.saved = [...line.saved.filter(s => !general.some(a => a.label === s.label)), ...general];
  }
  line.at += 1;
  await openJob(line);
}

async function handle(message, sender) {
  const inside = sender.id === chrome.runtime.id;
  if (!inside) return null;
  const line = await load();
  const fromApp = !sender.tab || /^https:\/\/(www\.)?hexacv\.online$/.test(sender.origin ?? "");
  const fromLine = !!line && sender.tab?.id === line.tabId && line.started && !line.over;

  if (message.type === "state" && (fromApp || sender.url?.startsWith(chrome.runtime.getURL("")))) {
    return {
      running: !!line?.started && !line.over,
      at: line?.at ?? 0, count: line?.jobs.length ?? 0, done: line?.done ?? 0,
      title: line?.jobs[line.at]?.title ?? "", company: line?.jobs[line.at]?.company ?? "",
      waiting: !!line && !line.started, over: !!line?.over,
      submitted: await waiting(),
    };
  }
  if (message.type === "start" && fromApp) return start(message.kit);
  if (message.type === "recorded" && fromApp) {
    return chrome.storage.local.set({ submitted: (await waiting()).filter(w => w.id !== message.id) });
  }
  if (message.type === "begin") return begin();
  if (message.type === "stop") {
    if (line) { line.over = true; await save(line); await tellHexa(); }
    return null;
  }
  if (!fromLine) return null;
  if (message.type === "kit") return pageKit(line, hostOf(sender.url));
  if (message.type === "allow" && sender.frameId === 0) {
    line.allowed = site(hostOf(sender.url));
    await save(line);
    return pageKit(line, hostOf(sender.url));
  }
  if (message.type === "frames" && sender.frameId === 0) {
    // The new frame needs a moment to load its own page.
    setTimeout(() => void inject(sender.tab.id), 1500);
    return null;
  }
  // Frames report to the bar, which is only in the main page.
  if (message.type === "filled" || message.type === "confirmed") {
    if (message.filled > 0 && !line.touched) await save({ ...line, touched: true });
    chrome.tabs.sendMessage(sender.tab.id, { ...message, frame: sender.frameId }, { frameId: 0 }).catch(() => {});
    return null;
  }
  if (message.type === "next" && sender.frameId === 0) return move(line, message.at, !!message.sent, message.answers);
  return null;
}

// One at a time: two messages together must not both move the line on.
let last = Promise.resolve();
chrome.runtime.onMessage.addListener((message, sender, reply) => {
  last = last.then(() => handle(message, sender)).then(reply, () => reply(null));
  return true;
});
chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (change.status === "complete") void inject(tabId);
});
