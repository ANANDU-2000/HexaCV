// Fills live company forms through the real extension, with a made-up person, and reports what was filled.
// It never presses Submit. npx tsx scripts/fast-apply-test.mts <jobs.json> <part> <parts>
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import puppeteer from "puppeteer-core";
import { formUrl } from "../shared/cloudApply";
import { detailsFrom } from "../shared/details";
import { NOT_KEPT } from "../shared/fastApply";
import { formAnswers } from "../shared/formAnswers";

const [file, part, parts] = [process.argv[2], Number(process.argv[3] ?? 0), Number(process.argv[4] ?? 1)];
const jobs = (JSON.parse(readFileSync(file, "utf8")) as { title: string; company: string; applyUrl: string }[]).filter((_, i) => i % parts === part);
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

// The store version asks for company pages once; here that is already allowed.
const dir = mkdtempSync(join(tmpdir(), "hexacv-ext-"));
cpSync("extension", dir, { recursive: true });
const manifest = JSON.parse(readFileSync(join(dir, "manifest.json"), "utf8"));
manifest.host_permissions = manifest.optional_host_permissions;
delete manifest.optional_host_permissions;
writeFileSync(join(dir, "manifest.json"), JSON.stringify(manifest));

const details = detailsFrom([], {
  phone: "9000000000", city: "Bengaluru", state: "Karnataka", pin: "560001", country: "India", address: "1 Test Street", relocate: "Yes", workIndia: "Yes", needsVisa: "No", office: "Yes",
  shifts: "Yes", english: "Fluent", pastCompanies: "None", experience: "0", currentCompany: "Fresher", currentTitle: "Fresher", currentCtc: "0", expectedCtc: "4 LPA", noticePeriod: "Immediately",
  degree: "B.Tech", college: "Test College", gradYear: "2026", linkedin: "https://www.linkedin.com/in/test-candidate", github: "https://github.com/test-candidate", website: "https://example.com", privacyOk: "Yes", surveyOk: "Yes",
}, 0);
const profile = { fullName: "Test Candidate", email: "test.candidate@example.com", phone: details.phone, city: details.city, linkedin: details.linkedin, github: details.github, portfolio: details.website, currentRole: "Fresher", yearsExperience: "0", expectedCtc: details.expectedCtc, noticePeriod: details.noticePeriod };
const pdf = Buffer.from("%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 300]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n").toString("base64");
const kit = {
  jobs: jobs.map((j, i) => ({ id: String(i), title: j.title, company: j.company, url: formUrl(j.applyUrl) ?? j.applyUrl, cv: "main", answers: formAnswers(details, { company: j.company, employers: [], inIndia: true, placeOk: true }) })),
  cvs: { main: { name: "Test-Candidate-CV.pdf", base64: pdf } }, profile, saved: [], notKept: NOT_KEPT.source,
};

const browser = await puppeteer.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: !process.env.SHOW, enableExtensions: [dir], defaultViewport: { width: 1366, height: 850 } });
const worker = await (await browser.waitForTarget(t => t.type() === "service_worker" && t.url().endsWith("background.js"))).worker();
await worker!.evaluate(`(()=>{globalThis.heard={};const real=chrome.tabs.sendMessage.bind(chrome.tabs);chrome.tabs.sendMessage=(id,m,o)=>{if(m.type==="filled"||m.type==="confirmed")heard[m.frame]=m;return real(id,m,o)}})()`);
await worker!.evaluate(`start(${JSON.stringify(kit)}).catch(e => console.log(e))`);
for (let i = 0; i < jobs.length; i++) {
  const began = Date.now();
  let seen: any = {};
  let pressed = "";
  for (let s = 0; s < 12; s++) {
    await wait(1000);
    seen = Object.values((await worker!.evaluate("heard")) as object);
    const some = seen.some((f: any) => f.filled || f.left.length);
    const page = (await browser.pages()).find(p => /^https/.test(p.url()));
    // A person opens the form; this press is that, and only where no form shows yet.
    if (s === 5 && page && !some) {
      pressed = String(await page.evaluate(`(()=>{const x=[...document.querySelectorAll('a,button')].find(x=>x.getBoundingClientRect().height>2&&/^(apply|apply now|i.m interested|apply for this job|apply manually|apply online)\\b/i.test((x.textContent||'').trim()));x?.click();return x?x.textContent.trim().slice(0,24):''})()`).catch(() => ""));
    }
    if (s > 7 && some && !pressed) break;
  }
  const page = (await browser.pages()).find(p => /^https/.test(p.url()));
  const bar = page ? await page.evaluate("[...document.documentElement.children].some(x=>x.tagName==='DIV')").catch(() => false) : false;
  const sum = (k: string) => seen.reduce((n: number, f: any) => n + (f[k] ?? 0), 0);
  console.log(JSON.stringify({ site: page ? new URL(page.url()).hostname : "none", company: jobs[i].company, filled: sum("filled"), cv: seen.some((f: any) => f.attached), left: seen.flatMap((f: any) => f.left).map((l: string) => l.slice(0, 50)), check: seen.some((f: any) => f.challenge), signIn: seen.some((f: any) => f.signIn), pressed, bar, s: Math.round((Date.now() - began) / 1000) }));
  if (page && process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/f${part}-${i}.jpg` as `${string}.jpg`, type: "jpeg", quality: 55 }).catch(() => {});
  // Every frame, each question beside its answer, to spot a wrong one.
  const values: string[] = [];
  for (const frame of page?.frames() ?? []) {
    values.push(...((await frame.evaluate(`[...document.querySelectorAll('input,select,textarea')].filter(e=>!['hidden','file','search'].includes(e.type)&&(e.type==='checkbox'||e.type==='radio'?e.checked:e.value)).map(e=>{const box=e.closest('.application-question,fieldset,[class*=fieldEntry]');const own=(e.labels?.[0]?.textContent||e.name||e.id||'').trim();const q=(box?.querySelector('.application-label,legend,label')?.textContent||'').trim();const pick=e.type==='radio'||e.type==='checkbox';return ((q&&q!==own?q+' > ':'')+(pick?'':own)).replace(/\\s+/g,' ').slice(0,90)+' = '+(pick?own:e.tagName==='SELECT'?e.selectedOptions[0]?.textContent:e.value).trim().slice(0,45)}).slice(0,30)`).catch(() => [])) as string[]));
  }
  console.log("   ", values.join(" ; "));
  await worker!.evaluate(`globalThis.heard={};load().then(line=>move(line,${i},false))`);
}
await browser.close();
process.exit(0);
