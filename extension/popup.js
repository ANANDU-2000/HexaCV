const KEY = "hexacvProfile";
const DEFAULT_APP_URL = "https://www.hexacv.online";
const FIELDS = ["fullName", "email", "phone", "city", "yearsExperience", "expectedCtc", "noticePeriod", "currentRole", "linkedin", "portfolio", "resumeName", "coverLetter", "appUrl"];
/** The ones most forms ask for. */
const CORE = [["fullName", "name"], ["email", "email"], ["phone", "phone"], ["city", "city"], ["currentRole", "role"], ["yearsExperience", "experience"], ["linkedin", "LinkedIn"]];
const NAMES = {
  fullName: "name", firstName: "first name", lastName: "last name", email: "email", phone: "phone", city: "city", yearsExperience: "experience",
  expectedCtc: "expected pay", noticePeriod: "notice period", currentRole: "role", linkedin: "LinkedIn", github: "GitHub", portfolio: "website", coverLetter: "cover note",
};
const WHY = { choose: "You choose", file: "Attach file", private: "Never filled", unknown: "You answer" };

const $ = id => document.getElementById(id);
const form = $("profileForm");
const count = (n, word) => `${n} ${word}${n === 1 ? "" : "s"}`;

let profile = {};
let tab = null;
/** 1 or 2 while setting up for the first time; 0 when editing everything at once. */
let step = 1;

/** Accounts get blocked there for automated filling. */
const PORTALS = /(^|\.)(linkedin\.com|naukri\.com|indeed\.(com|co\.in)|foundit\.in|shine\.com|glassdoor\.(com|co\.in)|internshala\.com|jooble\.org|adzuna\.(in|com))$/i;
const onSite = () => /^https?:/i.test(tab?.url || "");
const fillable = () => onSite() && !PORTALS.test(new URL(tab.url).hostname);

function appBase() {
  try {
    const url = new URL(profile.appUrl || DEFAULT_APP_URL);
    if (/^https?:$/.test(url.protocol)) return url.origin;
  } catch {
    // Fall back to the usual address.
  }
  return DEFAULT_APP_URL;
}

function setStatus(message, tone = "") {
  $("status").textContent = message;
  $("status").className = tone;
}

function showHome() {
  $("setup").hidden = true;
  $("home").hidden = false;
  $("openApp").href = `${appBase()}/dashboard`;

  const host = onSite() ? new URL(tab.url).hostname.replace(/^www\./, "") : "";
  $("siteTile").textContent = host ? host[0].toUpperCase() : "–";
  $("siteName").textContent = host || "Not a web page";
  $("siteTitle").textContent = host ? tab.title || "" : "Open a job application to fill it.";
  $("fillBtn").disabled = !fillable();
  if (host && !fillable()) setStatus("HexaCV doesn't fill forms here, to keep your account safe.");
  $("saveJobBtn").disabled = !host;

  const missing = CORE.filter(([name]) => !profile[name]).map(([, label]) => label);
  $("readyTitle").textContent = missing.length ? `${CORE.length - missing.length} of ${CORE.length} usual details saved` : "Your usual details are saved";
  $("readyNote").textContent = [missing.length && `Missing: ${missing.join(", ")}.`, profile.resumeName && `CV: ${profile.resumeName}`].filter(Boolean).join(" ");
}

function showForm(at) {
  step = at;
  $("home").hidden = true;
  $("setup").hidden = false;
  for (const set of form.querySelectorAll("[data-step]")) set.hidden = step !== 0 && Number(set.dataset.step) !== step;
  $("setupTitle").textContent = step === 0 ? "Your details" : step === 1 ? "Set up once, reuse everywhere" : "Your work";
  $("setupNote").textContent = step === 0 ? "Used to fill empty fields when you ask." : `Step ${step} of 2. ${step === 1 ? "The details every form asks for." : "Leave anything out that you'd rather type yourself."}`;
  $("backBtn").hidden = step === 1;
  $("backBtn").textContent = step === 0 ? "Cancel" : "Back";
  $("nextBtn").textContent = step === 0 ? "Save details" : step === 1 ? "Continue" : "Finish setup";
  $("formError").textContent = "";
  $("setupTitle").focus();
}

function writeForm() {
  for (const name of FIELDS) form.elements[name].value = profile[name] || (name === "appUrl" ? DEFAULT_APP_URL : "");
}

form.noValidate = true;
form.addEventListener("submit", async event => {
  event.preventDefault();
  const shown = [...form.querySelectorAll("input, textarea")].filter(el => !el.closest("[hidden]"));
  const wrong = shown.find(el => !el.checkValidity());
  if (wrong) {
    $("formError").textContent = wrong.name === "fullName" ? "Add your name." : wrong.name === "email" ? "Add a working email address." : "Start web addresses with https://";
    wrong.focus();
    return;
  }
  if (step === 1) return showForm(2);
  const next = { ...profile };
  for (const name of FIELDS) next[name] = form.elements[name].value.trim();
  try {
    await chrome.storage.local.set({ [KEY]: next });
  } catch {
    $("formError").textContent = "Your browser didn't save this. Try again.";
    return;
  }
  profile = next;
  showHome();
  setStatus("Saved in this browser.");
  (fillable() ? $("fillBtn") : $("editBtn")).focus();
});

$("backBtn").addEventListener("click", () => {
  if (step === 2) return showForm(1);
  showHome();
  $("editBtn").focus();
});

$("editBtn").addEventListener("click", () => {
  writeForm();
  showForm(0);
});

function showResult(result) {
  const filled = result.fieldCount || 0;
  const left = result.left || [];
  $("resultTitle").textContent = `${count(filled, "field")} filled`;
  $("resultFields").textContent = result.filledFields.map(key => NAMES[key] || key).join(", ");
  $("leftBlock").hidden = !left.length;
  $("leftTitle").textContent = `${left.length} left for you`;
  $("leftList").replaceChildren(
    ...left.map(item => {
      const row = document.createElement("li");
      const label = document.createElement("span");
      const why = document.createElement("span");
      label.textContent = item.label;
      why.textContent = item.why === "file" && profile.resumeName ? `Attach ${profile.resumeName}` : WHY[item.why] || WHY.unknown;
      row.append(label, why);
      return row;
    })
  );
  $("result").hidden = false;
  $("result").focus();
}

$("fillBtn").addEventListener("click", async () => {
  $("result").hidden = true;
  setStatus("");
  $("fillBtn").disabled = true;
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
    const [{ result }] = await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      func: saved => window.__hexacvRunFill?.(saved),
      args: [profile],
    });
    if (result?.fieldCount) showResult(result);
    else setStatus("No empty field here matches your saved details. Some sites keep their form in a frame HexaCV can't reach.");
  } catch {
    setStatus("Your browser doesn't let extensions work on this page.", "err");
  } finally {
    $("fillBtn").disabled = !fillable();
  }
});

$("saveJobBtn").addEventListener("click", () => {
  const target = new URL(`${appBase()}/apply/new`);
  target.searchParams.set("url", tab.url);
  if (tab.title) target.searchParams.set("title", tab.title.slice(0, 120));
  chrome.tabs.create({ url: target.toString() });
});

async function showLine() {
  const state = await chrome.runtime.sendMessage({ type: "state" }).catch(() => null);
  $("line").hidden = !state?.running;
  if (!state?.running) return;
  $("lineTitle").textContent = `Fast Apply: ${state.at + 1} of ${state.count}`;
  $("lineNote").textContent = `${state.title}, ${state.company}`;
}
$("stopBtn").addEventListener("click", async () => {
  await chrome.runtime.sendMessage({ type: "stop" });
  await showLine();
  setStatus("Stopped. Start again from HexaCV.");
});

(async () => {
  void showLine();
  const [saved, tabs] = await Promise.all([chrome.storage.local.get(KEY), chrome.tabs.query({ active: true, currentWindow: true })]);
  tab = tabs[0] ?? null;
  profile = saved[KEY] || {};
  if (profile.fullName || profile.email) return showHome();
  writeForm();
  showForm(1);
})();
