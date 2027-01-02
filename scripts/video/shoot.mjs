// Photographs the real app screens with a made-up person; nothing leaves this computer.
import { createRequire } from "module";
import path from "path";
const [,, PW, EXE, SUPER, OUT, SITE = "http://127.0.0.1:4878"] = process.argv;
const require = createRequire(import.meta.url);
const { chromium } = require(PW);
const superjson = (await import("file:///" + SUPER.replace(/\\/g, "/"))).default;
const at = (h, m, d = 5) => new Date(`2027-01-0${d}T${String(h).padStart(2,"0")}:${String(m).padStart(2,"0")}:00+05:30`).toISOString();
const NOW = at(7, 30);
const base = { userId: "u", jobId: null, postId: null, to: "", test: false, claimedAt: null, sentAt: null, attempts: 1, messageId: null, error: null, createdAt: at(1,0), updatedAt: NOW };
const item = (id, title, company, to, status, t, x = {}) => ({ ...base, location: "Bengaluru", domain: to.split("@")[1], site: null, id, applicationId: "a" + id, title, company, to, status, scheduledAt: t, sentAt: status === "sent" ? t : null, ...x });
/* Invented marks for invented companies. */
const mark = (bg, art) => `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="${bg}"/>${art}</svg>`;
const LOGOS = {
  "meridianlabs.example": mark("#5B4BDB", '<g fill="none" stroke="#fff" stroke-width="5"><circle cx="32" cy="32" r="17"/><path d="M32 15c-12 10-12 24 0 34 12-10 12-24 0-34z"/></g>'),
  "northwind.example": mark("#0F6FDE", '<g fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"><path d="M14 26h26q8 0 8-7t-8-7"/><path d="M14 38h32q8 0 8 7t-8 7"/></g>'),
  "kaverisystems.example": mark("#0A8F8F", '<g fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round"><path d="M12 24q10-9 20 0t20 0M12 40q10-9 20 0t20 0"/></g>'),
  "bluepeak.example": mark("#17345C", '<path d="M10 48 27 20l9 14 5-7 13 21z" fill="#fff"/><circle cx="46" cy="17" r="5" fill="#FFC53D"/>'),
  "orbitmedia.example": mark("#E4572E", '<circle cx="32" cy="32" r="9" fill="#fff"/><ellipse cx="32" cy="32" rx="23" ry="10" fill="none" stroke="#fff" stroke-width="4" transform="rotate(-28 32 32)"/>'),
  "sunrisebank.example": mark("#F2A007", '<path d="M14 42a18 18 0 0 1 36 0z" fill="#fff"/><path d="M12 49h40" stroke="#fff" stroke-width="5" stroke-linecap="round"/>'),
  "tamarindtech.example": mark("#8A2E5D", '<path d="M18 18h28M32 18v30" stroke="#fff" stroke-width="8" stroke-linecap="round"/>'),
};
const items = [
  item("1", "Junior Data Analyst", "Meridian Labs", "careers@meridianlabs.example", "sent", at(6, 5)),
  item("2", "MIS Executive", "Northwind Retail", "jobs@northwind.example", "sent", at(6, 32)),
  item("3", "Business Analyst Trainee", "Kaveri Systems", "hr@kaverisystems.example", "sent", at(7, 1)),
  item("4", "Data Analyst", "Bluepeak Foods", "careers@bluepeak.example", "scheduled", at(7, 48), { why: ["In Bengaluru, one of your places", "Asks for 0 to 1 year; you have 1", "Names SQL, Excel and Power BI, all in your CV"], quote: "Send your CV to careers@bluepeak.example" }),
  item("5", "Power BI Developer", "Tamarind Tech", "jobs@tamarindtech.example", "scheduled", at(8, 10), { location: "Chennai", postId: "p5" }),
  item("6", "Reporting Analyst", "Orbit Media", "hiring@orbitmedia.example", "scheduled", at(8, 30), { location: "Hyderabad" }),
];
const overview = {
  rule: { resumeId: "r", dailyLimit: 6, weeklyLimit: 30, monthlyLimit: 200, startTime: "06:00", endTime: "11:00", timezone: "Asia/Kolkata", safeMode: false, status: "active", consentAt: at(1,0), confirmedAt: at(1,0), note: null, updatedAt: at(1,0) },
  lastCheckedAt: NOW,
  settings: { maxDailyLimit: 10, maxWeeklyLimit: 70, maxMonthlyLimit: 200, delayMinutes: 30, maxAgeDays: 14, forceSafeMode: false },
  allowed: true, gmail: { status: "connected", email: "asha@example.com" }, aiSpent: false,
  review: { found: 64, suitable: 18, leftOut: [{ reason: "experience", count: 27 }, { reason: "place", count: 12 }, { reason: "role", count: 7 }], addCity: null, addRole: null, toPick: 0 },
  counts: { discovered: 1977, suitable: 18, emailable: 8, cvs: 4, scheduled: 1, sent: 3, asking: 0, failed: 0 },
  used: { today: 3, week: 9, month: 9 }, items,
  plan: { perDay: 10, left: 87, warm: 10 },
  byHand: [{ location: "Mumbai", domain: "sunrisebank.example", site: null, jobId: "f".repeat(32), postId: null, title: "Reporting Analyst", company: "Sunrise Bank", applyUrl: "https://example.com", reasons: ["This company takes applications on its own site."], to: null }],
  activity: [],
};
const sections = [
  { id: "h", type: "header", order: 0, visible: true, content: { header: { name: "Asha Menon", email: "asha@example.com", phone: "+91 90000 00000", location: "Bengaluru", links: [], jobTitle: "Data Analyst" } } },
  { id: "s", type: "summary", order: 1, visible: true, content: { summary: "Data analyst with one year of experience in SQL, Excel and Power BI. Built weekly sales dashboards and cleaned order data for a 12-person retail team." } },
  { id: "k", type: "skills", order: 2, visible: true, content: { skills: [{ category: "Analysis", skills: ["SQL", "Excel", "Power BI", "Python"] }, { category: "Working", skills: ["Reporting", "Data cleaning", "Stakeholder updates"] }] } },
  { id: "e", type: "experience", order: 3, visible: true, content: { experiences: [{ id: "e1", company: "Lotus Stores", role: "Data Analyst Intern", startDate: "Jan 2026", endDate: "", current: true, description: ["Built a Power BI sales dashboard the retail team opens every Monday.", "Wrote SQL queries that replaced a three-hour manual report.", "Cleaned 40,000 order records and documented the rules used."] }] } },
  { id: "p", type: "projects", order: 4, visible: true, content: { projects: [{ id: "p1", name: "Food delivery demand study", description: "Compared order volume by hour and area for a public data set and presented three findings.", technologies: ["Python", "pandas"] }] } },
  { id: "d", type: "education", order: 5, visible: true, content: { educations: [{ id: "d1", institution: "Example University", degree: "B.Sc.", field: "Statistics", graduationDate: "2025", gpa: "" }] } },
];
const app = {
  id: "a4", jobId: null, job: { title: "Data Analyst", company: "Bluepeak Foods", location: "Bengaluru", applyUrl: null, description: "We need a data analyst with SQL, Excel and Power BI to build sales reports for our food brands. 0 to 1 year of experience. Send your CV to careers@bluepeak.example with a short note about a dashboard you built." },
  resumeId: "r", resumeTitle: "Asha main CV", sections, status: "ready",
  changes: [{ id: "summary", kind: "summary", itemId: null, label: "Summary", before: ["Statistics graduate looking for a data role."], after: [sections[1].content.summary], accepted: true }],
  coverLetter: "", answers: [],
  email: { subject: "Data Analyst application: Asha Menon", body: "Hello,\n\nI am applying for the Data Analyst role at Bluepeak Foods. At Lotus Stores I built a Power BI sales dashboard the retail team opens every Monday, and wrote the SQL behind it.\n\nMy CV is attached. I am in Bengaluru and can start in two weeks.\n\nRegards,\nAsha Menon", source: "ai" },
  delivery: { status: "scheduled", to: "careers@bluepeak.example", test: false, at: at(7,48), messageId: null },
  draftedAt: at(6,50), draftCount: 1, notes: "", followUpDate: null, appliedAt: null, interviewAt: null, outcomeNote: "", createdAt: at(6,50), updatedAt: at(6,50),
};
const strip = ({ userId, ...x }) => x;
const sum = (id, title, company, status, x = {}) => ({ id, title, company, status, followUpDate: null, appliedAt: at(6,5), interviewAt: null, updatedAt: NOW, fitted: true, subject: title + " application: Asha Menon", delivery: { status: "sent", to: { a1: "careers@meridianlabs.example", a2: "jobs@northwind.example", a3: "hr@kaverisystems.example" }[id] ?? "", test: false, at: at(6,5), messageId: "m" }, ...x });
const BASE = {
  "auth.me": { id: "u", name: "Asha Menon", email: "asha@example.com", role: "user" },
  "credits.getBalance": { balance: 46, plan: "pro" },
  "automation.overview": overview,
  "resume.list": [{ id: "r", title: "Asha main CV", content: JSON.stringify({ sections }), createdAt: at(1,0), updatedAt: at(1,0) }],
  "applications.get": { application: app, skills: { matched: ["SQL", "Excel", "Power BI"], missing: [] }, draftsLeft: 2, canDraft: true },
  "automation.forApplication": { to: "careers@bluepeak.example", contactOnly: false, workRule: null, gmail: { status: "connected", email: "asha@example.com" }, allowed: true, paused: false, testOnly: false, items: [strip(items[3])] },
  "applications.list": [sum("a9","Data Analyst","Orbit Media","interview",{ interviewAt: "2027-01-07T11:00", appliedAt: "2026-12-29T03:30:00.000Z", delivery: { status: "sent", to: "hiring@orbitmedia.example", test: false, at: "2026-12-29T03:30:00.000Z", messageId: "m" } }), sum("a1","Junior Data Analyst","Meridian Labs","applied"), sum("a2","MIS Executive","Northwind Retail","applied"), sum("a3","Business Analyst Trainee","Kaveri Systems","applied"), sum("a4","Data Analyst","Bluepeak Foods","ready",{ appliedAt: null, delivery: app.delivery })],
};
const done = { "automation.overview": { ...overview, used: { today: 4, week: 10, month: 10 }, plan: { perDay: 10, left: 86, warm: 10 }, items: items.map(i => (i.id === "4" ? { ...i, status: "sent", sentAt: NOW } : i)) } };
const still = page => page.addStyleTag({ content: ".hx-fly{visibility:hidden}.hx-ring{opacity:1!important;animation:none!important}.is-sending .hs-env{visibility:hidden}" });
const sending = { "automation.overview": { ...overview, items: items.map(i => (i.id === "4" ? { ...i, status: "sending" } : i)) } };
const browser = await chromium.launch({ executablePath: EXE });
const missing = new Set();
const shoot = async (name, url, { w = 1280, h = 800, full = false, scale = 2, prep, data, live, scheme } = {}) => {
  const from = n => live?.[n] ?? data?.[n] ?? BASE[n];
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: scale, timezoneId: "Asia/Kolkata", locale: "en-IN", colorScheme: scheme, serviceWorkers: "block" });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(NOW));
  await page.route("**/*", route => {
    const u = new URL(route.request().url());
    if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return route.continue();
    if (u.hostname !== "127.0.0.1") return route.abort();
    if (!u.pathname.startsWith("/api/")) return route.continue();
    const logo = u.pathname.match(/^\/api\/logo\/(.+)$/);
    if (logo) return LOGOS[logo[1]] ? route.fulfill({ contentType: "image/svg+xml", body: LOGOS[logo[1]] }) : route.fulfill({ status: 404 });
    const names = u.pathname.split("/").pop().split(",");
    const body = names.map(n => { if (!from(n)) { missing.add(n); return { error: superjson.serialize({ message: "none", code: -32004, data: { code: "NOT_FOUND", httpStatus: 404 } }) }; } return { result: { data: superjson.serialize(from(n)) } }; });
    return route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
  page.on("pageerror", e => console.log(name, "page error:", e.message.slice(0, 200)));
  await page.goto(SITE + url, { waitUntil: "load" });
  await page.waitForTimeout(2500);
  if (prep) await prep(page);
  await page.screenshot({ path: path.join(OUT, name + ".png"), fullPage: full });
  const boxes = await page.evaluate(() => [...document.querySelectorAll("h1,h2,li,dl,summary,[role=status]")].slice(0, 30).map(e => { const r = e.getBoundingClientRect(); return [e.tagName, (e.innerText || "").slice(0, 40).replace(/\n/g, " / "), Math.round(r.x), Math.round(r.y + scrollY), Math.round(r.width), Math.round(r.height)]; }));
  console.log(name, JSON.stringify(boxes));
  await ctx.close();
};
const open = async page => { await page.getByRole("button", { name: "Read it" }).click(); await page.getByRole("dialog").getByText("Asha Menon").first().waitFor().catch(() => {}); await page.waitForTimeout(1200); };
const email = async page => { await open(page); await page.getByRole("dialog").getByRole("tab", { name: "Email" }).or(page.getByRole("dialog").getByRole("button", { name: "Email", exact: true })).first().click(); await page.waitForTimeout(600); };
const look = { w: 1280, h: 738, scale: 2 };
// Going to sent while the page is open is what makes it say "Sent!".
const live = { ...sending };
await Promise.all([
  shoot("home", "/dashboard", { ...look, prep: still }),
  shoot("cv", "/dashboard", { ...look, prep: open }),
  shoot("email", "/dashboard", { ...look, prep: email }),
  shoot("sending", "/dashboard", { ...look, data: sending, prep: still }),
  shoot("sent", "/dashboard", { ...look, live, prep: async page => { Object.assign(live, done, { "applications.list": BASE["applications.list"].map(a => (a.id === "a4" ? { ...a, status: "applied", appliedAt: NOW } : a)) }); await page.getByText("Sent!").waitFor({ timeout: 70000 }); await page.waitForTimeout(1300); await still(page); } }),
]);
console.log("not mocked:", [...missing]);
await browser.close();
